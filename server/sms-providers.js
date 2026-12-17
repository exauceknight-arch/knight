// Fournisseurs SMS. Chacun expose send(to, message) → { id } ou lève une SmsError.
// Le choix se fait avec la variable SMS_PROVIDER : console (défaut), africastalking, twilio, http.
"use strict";

// permanent = inutile de réessayer (numéro invalide, refus définitif).
class SmsError extends Error {
  constructor(message, { permanent = false } = {}) { super(message); this.permanent = permanent; }
}

// Codes HTTP où un nouvel essai a une chance de réussir (surcharge, panne, configuration à corriger).
const retryableStatus = (s) => s === 401 || s === 403 || s === 408 || s === 429 || s >= 500;

async function post(url, { headers = {}, form, json, timeoutMs = 15000 }) {
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json",
        ...(form ? { "Content-Type": "application/x-www-form-urlencoded" } : {}),
        ...(json ? { "Content-Type": "application/json" } : {}),
        ...headers
      },
      body: form ? new URLSearchParams(form).toString() : JSON.stringify(json),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (e) {
    throw new SmsError(`Réseau : ${e.name === "TimeoutError" ? "délai dépassé" : e.message}`);
  }
  const text = await res.text();
  let body = null;
  try { body = JSON.parse(text); } catch {}
  return { status: res.status, body, text };
}

function required(env, names) {
  const missing = names.filter((n) => !env[n]);
  if (missing.length) throw new Error(`Configuration SMS incomplète : ${missing.join(", ")}`);
}

// ---------- Console (développement : rien n'est envoyé) ----------
function consoleProvider({ log = console.log } = {}) {
  return {
    name: "console",
    async send(to, message) {
      log(`[sms console] → ${to} : ${message}`);
      return { id: null };
    }
  };
}

// ---------- Africa's Talking ----------
// https://developers.africastalking.com/docs/sms/sending
function africastalking(env) {
  required(env, ["AT_USERNAME", "AT_API_KEY"]);
  const base = env.AT_BASE_URL || (env.AT_USERNAME === "sandbox"
    ? "https://api.sandbox.africastalking.com"
    : "https://api.africastalking.com");
  return {
    name: "africastalking",
    async send(to, message) {
      const form = { username: env.AT_USERNAME, to, message };
      if (env.AT_SENDER_ID) form.from = env.AT_SENDER_ID;
      const r = await post(`${base}/version1/messaging`, { headers: { apiKey: env.AT_API_KEY }, form });
      if (r.status < 200 || r.status >= 300) {
        throw new SmsError(`Africa's Talking HTTP ${r.status} : ${r.text.slice(0, 200)}`, { permanent: !retryableStatus(r.status) });
      }
      const rec = r.body?.SMSMessageData?.Recipients?.[0];
      if (!rec) throw new SmsError(`Africa's Talking : ${r.body?.SMSMessageData?.Message || "réponse inattendue"}`);
      // 100 traité, 101 envoyé, 102 en file : acceptés. 403 numéro invalide, 406 liste noire : définitifs.
      if ([100, 101, 102].includes(rec.statusCode)) return { id: rec.messageId || null };
      throw new SmsError(`Africa's Talking : ${rec.status} (${rec.statusCode})`, { permanent: [403, 404, 406, 407].includes(rec.statusCode) });
    }
  };
}

// ---------- Twilio ----------
// https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource
function twilio(env) {
  required(env, ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"]);
  if (!env.TWILIO_FROM && !env.TWILIO_MESSAGING_SERVICE_SID) {
    throw new Error("Configuration SMS incomplète : TWILIO_FROM ou TWILIO_MESSAGING_SERVICE_SID");
  }
  const base = env.TWILIO_BASE_URL || "https://api.twilio.com";
  const auth = "Basic " + Buffer.from(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`).toString("base64");
  return {
    name: "twilio",
    async send(to, message) {
      const form = { To: to, Body: message };
      if (env.TWILIO_MESSAGING_SERVICE_SID) form.MessagingServiceSid = env.TWILIO_MESSAGING_SERVICE_SID;
      else form.From = env.TWILIO_FROM;
      const r = await post(`${base}/2010-04-01/Accounts/${encodeURIComponent(env.TWILIO_ACCOUNT_SID)}/Messages.json`, { headers: { Authorization: auth }, form });
      if (r.status >= 200 && r.status < 300) return { id: r.body?.sid || null };
      throw new SmsError(`Twilio HTTP ${r.status}${r.body?.code ? ` (code ${r.body.code})` : ""} : ${r.body?.message || r.text.slice(0, 200)}`,
        { permanent: !retryableStatus(r.status) });
    }
  };
}

// ---------- Passerelle HTTP générique (agrégateur local, opérateur…) ----------
// POST JSON { to, message } vers SMS_HTTP_URL, avec « Authorization: Bearer SMS_HTTP_TOKEN » si fourni.
// Réponse 2xx = envoyé ; le champ « id » de la réponse est conservé s'il existe.
function http(env) {
  required(env, ["SMS_HTTP_URL"]);
  return {
    name: "http",
    async send(to, message) {
      const headers = env.SMS_HTTP_TOKEN ? { Authorization: `Bearer ${env.SMS_HTTP_TOKEN}` } : {};
      const r = await post(env.SMS_HTTP_URL, { headers, json: { to, message } });
      if (r.status >= 200 && r.status < 300) return { id: r.body?.id != null ? String(r.body.id) : null };
      throw new SmsError(`Passerelle HTTP ${r.status} : ${r.text.slice(0, 200)}`, { permanent: !retryableStatus(r.status) });
    }
  };
}

const PROVIDERS = { console: consoleProvider, africastalking, twilio, http };

function fromEnv(env = process.env) {
  const name = (env.SMS_PROVIDER || "console").toLowerCase();
  const make = PROVIDERS[name];
  if (!make) throw new Error(`SMS_PROVIDER inconnu : ${name} (choix : ${Object.keys(PROVIDERS).join(", ")})`);
  return make(env);
}

module.exports = { fromEnv, SmsError, PROVIDERS };
