"use strict";
process.env.NODE_ENV = "test";
const { test, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { open } = require("../server/db");
const sms = require("../server/sms");
const { fromEnv } = require("../server/sms-providers");

// ---------- Faux serveur qui imite les API des fournisseurs ----------
let mock, mockUrl;
const recus = [];
let reponse = () => [200, {}];

before(async () => {
  mock = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      recus.push({ method: req.method, url: req.url, headers: req.headers, body });
      const [status, json] = reponse(req, body);
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(json));
    });
  });
  await new Promise((r) => mock.listen(0, "127.0.0.1", r));
  mockUrl = `http://127.0.0.1:${mock.address().port}`;
});
after(() => mock.close());
beforeEach(() => { recus.length = 0; });

const silence = () => {};
const demande = { ref: "KIN-261217-ABCDEF", doc: "acte-naissance", commune: "Lemba", tel: "0812345678" };

function nouvelleBase() {
  const db = open(":memory:");
  db.prepare("INSERT INTO demandes (ref, doc, commune, nom, tel, created_at, updated_at) VALUES (?, ?, ?, 'Test', ?, 0, 0)")
    .run(demande.ref, demande.doc, demande.commune, demande.tel);
  return db;
}
const file = (db) => db.prepare("SELECT * FROM notifications ORDER BY id").all();

// ---------- Numéros et texte ----------
test("numéros congolais mis au format international", () => {
  assert.equal(sms.versE164("0812345678"), "+243812345678");
  assert.equal(sms.versE164("+243 812 345 678"), "+243812345678");
  assert.equal(sms.versE164("243 81 234 5678"), "+243812345678");
  assert.equal(sms.versE164("812345678"), "+243812345678");
  assert.equal(sms.versE164("00243812345678"), "+243812345678");
  assert.equal(sms.versE164("+33 6 12 34 56 78"), "+33612345678");
  assert.equal(sms.versE164("12345"), null);
  assert.equal(sms.versE164(""), null);
});

test("les messages restent dans l'alphabet GSM (160 caractères par SMS)", () => {
  assert.equal(sms.versGsm("Prête à retirer « vite » – œuvre’s"), 'Prete à retirer " vite " - oeuvre\'s');
  assert.equal(sms.versGsm("éèàùÉÇ"), "éèàùÉÇ", "les accents GSM sont conservés");
  const m = sms.messagePour(demande, "prete");
  assert.ok(!/[êîôû«»’]/.test(m));
});

// ---------- Fournisseurs ----------
test("configuration incomplète refusée", () => {
  assert.throws(() => fromEnv({ SMS_PROVIDER: "africastalking" }), /AT_USERNAME, AT_API_KEY/);
  assert.throws(() => fromEnv({ SMS_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC1", TWILIO_AUTH_TOKEN: "t" }), /TWILIO_FROM/);
  assert.throws(() => fromEnv({ SMS_PROVIDER: "pigeon" }), /inconnu/);
  assert.equal(fromEnv({}).name, "console");
});

test("Africa's Talking : requête conforme et succès", async () => {
  reponse = () => [201, { SMSMessageData: { Message: "Sent to 1/1", Recipients: [{ statusCode: 101, number: "+243812345678", status: "Success", messageId: "ATXid_1" }] } }];
  const p = fromEnv({ SMS_PROVIDER: "africastalking", AT_USERNAME: "mdc", AT_API_KEY: "cle-secrete", AT_SENDER_ID: "MAIRIE", AT_BASE_URL: mockUrl });
  const r = await p.send("+243812345678", "Bonjour");
  assert.equal(r.id, "ATXid_1");
  const req = recus[0];
  assert.equal(req.url, "/version1/messaging");
  assert.equal(req.headers.apikey, "cle-secrete");
  assert.equal(req.headers["content-type"], "application/x-www-form-urlencoded");
  assert.deepEqual(Object.fromEntries(new URLSearchParams(req.body)), { username: "mdc", to: "+243812345678", message: "Bonjour", from: "MAIRIE" });
});

test("Africa's Talking : numéro refusé = échec définitif", async () => {
  reponse = () => [201, { SMSMessageData: { Message: "Sent to 0/1", Recipients: [{ statusCode: 403, status: "InvalidPhoneNumber" }] } }];
  const p = fromEnv({ SMS_PROVIDER: "africastalking", AT_USERNAME: "mdc", AT_API_KEY: "k", AT_BASE_URL: mockUrl });
  await assert.rejects(p.send("+243812345678", "x"), (e) => e.permanent === true && /InvalidPhoneNumber/.test(e.message));
});

test("Twilio : authentification, expéditeur et erreurs", async () => {
  reponse = () => [201, { sid: "SM123" }];
  const p = fromEnv({ SMS_PROVIDER: "twilio", TWILIO_ACCOUNT_SID: "AC42", TWILIO_AUTH_TOKEN: "tok", TWILIO_FROM: "+15550001111", TWILIO_BASE_URL: mockUrl });
  assert.equal((await p.send("+243812345678", "Bonjour")).id, "SM123");
  assert.equal(recus[0].url, "/2010-04-01/Accounts/AC42/Messages.json");
  assert.equal(recus[0].headers.authorization, "Basic " + Buffer.from("AC42:tok").toString("base64"));
  assert.deepEqual(Object.fromEntries(new URLSearchParams(recus[0].body)), { To: "+243812345678", Body: "Bonjour", From: "+15550001111" });

  reponse = () => [400, { code: 21211, message: "Invalid 'To' Phone Number" }];
  await assert.rejects(p.send("+243", "x"), (e) => e.permanent === true && /21211/.test(e.message));
  reponse = () => [503, { message: "Service unavailable" }];
  await assert.rejects(p.send("+243812345678", "x"), (e) => e.permanent === false);
});

test("passerelle HTTP générique : JSON + jeton", async () => {
  reponse = () => [200, { id: 77 }];
  const p = fromEnv({ SMS_PROVIDER: "http", SMS_HTTP_URL: mockUrl + "/sms", SMS_HTTP_TOKEN: "jeton" });
  assert.equal((await p.send("+243812345678", "Bonjour")).id, "77");
  assert.equal(recus[0].headers.authorization, "Bearer jeton");
  assert.deepEqual(JSON.parse(recus[0].body), { to: "+243812345678", message: "Bonjour" });
});

test("une panne réseau est réessayée", async () => {
  const p = fromEnv({ SMS_PROVIDER: "http", SMS_HTTP_URL: "http://127.0.0.1:1/sms" });
  await assert.rejects(p.send("+243812345678", "x"), (e) => e.permanent === false && /Réseau/.test(e.message));
});

// ---------- File d'attente et envoi ----------
test("un message mis en file est envoyé aussitôt", async () => {
  const db = nouvelleBase();
  const envoyes = [];
  const envoyeur = sms.creerEnvoyeur(db, { name: "test", send: async (to, m) => (envoyes.push([to, m]), { id: "x1" }) }, { log: silence });
  envoyeur.demarrer();
  sms.enfilerConfirmation(db, demande);
  await new Promise((r) => setTimeout(r, 50));
  await envoyeur.arreter();
  assert.equal(envoyes.length, 1);
  assert.equal(envoyes[0][0], "+243812345678");
  const [n] = file(db);
  assert.equal(n.envoye, 1);
  assert.equal(n.fournisseur_id, "x1");
  assert.equal(n.tentatives, 1);
});

test("échec temporaire : nouvel essai programmé, puis abandon après 5 tentatives", async () => {
  const db = nouvelleBase();
  const { SmsError } = require("../server/sms-providers");
  const envoyeur = sms.creerEnvoyeur(db, { name: "test", send: async () => { throw new SmsError("HTTP 503"); } }, { log: silence });
  sms.enfiler(db, demande, "traitement");

  const avant = Date.now();
  await envoyeur.passage();
  let [n] = file(db);
  assert.equal(n.envoye, 0);
  assert.equal(n.tentatives, 1);
  assert.ok(n.prochain_essai >= avant + 60e3, "réessai dans 1 minute");
  assert.equal(await envoyeur.passage(), 0, "pas renvoyé avant l'heure");

  for (let i = 2; i <= sms.MAX_TENTATIVES; i++) {
    db.prepare("UPDATE notifications SET prochain_essai = 0").run();
    await envoyeur.passage();
  }
  [n] = file(db);
  assert.equal(n.envoye, 2, "abandonné");
  assert.equal(n.tentatives, sms.MAX_TENTATIVES);
  assert.match(n.derniere_erreur, /503/);

  // L'administrateur peut le relancer.
  assert.equal(sms.renvoyer(db, n.id), true);
  assert.equal(file(db)[0].envoye, 0);
  assert.equal(sms.etat(db).attente, 1);
});

test("échec définitif et numéro invalide : abandon immédiat", async () => {
  const db = nouvelleBase();
  const { SmsError } = require("../server/sms-providers");
  const envoyeur = sms.creerEnvoyeur(db, { name: "test", send: async () => { throw new SmsError("refusé", { permanent: true }); } }, { log: silence });
  sms.enfiler(db, demande, "traitement");
  sms.enfiler(db, { ...demande, tel: "123" }, "traitement");
  await envoyeur.passage();
  const [a, b] = file(db);
  assert.equal(a.envoye, 2);
  assert.equal(b.envoye, 2);
  assert.match(b.derniere_erreur, /Numéro invalide/);
  const e = sms.etat(db);
  assert.equal(e.abandonnes, 2);
  assert.equal(e.problemes.length, 2);
});

test("anciennes bases : les colonnes de suivi sont ajoutées au démarrage", () => {
  const { DatabaseSync } = require("node:sqlite");
  const os = require("node:os");
  const path = require("node:path");
  const fs = require("node:fs");
  const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "mdc-")), "ancienne.sqlite");
  const old = new DatabaseSync(f);
  old.exec("CREATE TABLE notifications (id INTEGER PRIMARY KEY, ref TEXT NOT NULL, tel TEXT NOT NULL, message TEXT NOT NULL, envoye INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL)");
  old.exec("INSERT INTO notifications (ref, tel, message, created_at) VALUES ('R', '0812345678', 'm', 1)");
  old.close();
  const db = open(f);
  const n = db.prepare("SELECT * FROM notifications").get();
  assert.equal(n.tentatives, 0);
  assert.equal(n.prochain_essai, 0);
  db.close();
});
