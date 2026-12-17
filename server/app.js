// Serveur HTTP : API citoyens, API agents et fichiers statiques. Aucune dépendance externe.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { tx } = require("./db");
const auth = require("./auth");
const sms = require("./sms");
const { COMMUNES, DOCUMENTS, STATUTS, TRANSITIONS } = require("./catalogue");

const ROOT = path.join(__dirname, "..");
const STATIC = { "/agent": path.join(ROOT, "agent"), "": path.join(ROOT, "app") };
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png"
};
const COOKIE = "mdc_session";
const MAX_BODY = 10 * 1024;

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// ---------- Utilitaires ----------
const digits = (s) => String(s || "").replace(/\D/g, "");
// Compare les 9 derniers chiffres (numéro national en RDC), avec ou sans +243 / 0.
const sameTel = (a, b) => digits(a).slice(-9) === digits(b).slice(-9);

function newRef(db) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  for (;;) {
    const bytes = crypto.randomBytes(6);
    const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
    const ref = `KIN-${ymd}-${code}`;
    if (!db.prepare("SELECT 1 FROM demandes WHERE ref = ?").get(ref)) return ref;
  }
}

function str(v, field, { max = 200, required = true } = {}) {
  const s = typeof v === "string" ? v.trim() : "";
  if (required && !s) throw new HttpError(400, `Champ obligatoire : ${field}`);
  if (s.length > max) throw new HttpError(400, `Champ trop long : ${field}`);
  return s;
}

function send(res, status, body, headers = {}) {
  const data = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(data);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) {
      return reject(new HttpError(415, "Content-Type attendu : application/json"));
    }
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) { reject(new HttpError(413, "Requête trop volumineuse")); req.destroy(); }
      else chunks.push(c);
    });
    req.on("end", () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}")); }
      catch { reject(new HttpError(400, "JSON invalide")); }
    });
    req.on("error", reject);
  });
}

function cookies(req) {
  return Object.fromEntries((req.headers.cookie || "").split(";").map((c) => {
    const i = c.indexOf("=");
    return i < 0 ? [c.trim(), ""] : [c.slice(0, i).trim(), decodeURIComponent(c.slice(i + 1).trim())];
  }));
}

function sessionCookie(token, maxAgeSec) {
  const secure = process.env.COOKIE_SECURE === "1" ? "; Secure" : "";
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAgeSec}${secure}`;
}

const publicAgent = (a) => ({ id: a.id, email: a.email, nom: a.nom, role: a.role, commune: a.commune, actif: !!a.actif });

// ---------- Application ----------
function createApp(db, options = {}) {
  const q = {
    insertDemande: db.prepare(`INSERT INTO demandes (ref, doc, commune, nom, tel, motif, statut, created_at, updated_at)
                               VALUES (?, ?, ?, ?, ?, ?, 'envoyee', ?, ?)`),
    insertHist: db.prepare("INSERT INTO historique (ref, statut, note, agent_id, created_at) VALUES (?, ?, ?, ?, ?)"),
    getDemande: db.prepare("SELECT * FROM demandes WHERE ref = ?"),
    histPublic: db.prepare("SELECT statut, note, created_at FROM historique WHERE ref = ? ORDER BY created_at, id"),
    histAgent: db.prepare(`SELECT h.statut, h.note, h.created_at, a.nom AS agent FROM historique h
                           LEFT JOIN agents a ON a.id = h.agent_id WHERE h.ref = ? ORDER BY h.created_at, h.id`),
    setStatut: db.prepare("UPDATE demandes SET statut = ?, updated_at = ? WHERE ref = ?"),
    sessionAgent: db.prepare(`SELECT a.* FROM sessions s JOIN agents a ON a.id = s.agent_id
                              WHERE s.token_hash = ? AND s.expires_at > ? AND a.actif = 1`),
    agentByEmail: db.prepare("SELECT * FROM agents WHERE email = ?"),
    insertSession: db.prepare("INSERT INTO sessions (token_hash, agent_id, expires_at) VALUES (?, ?, ?)"),
    deleteSession: db.prepare("DELETE FROM sessions WHERE token_hash = ?"),
    purgeSessions: db.prepare("DELETE FROM sessions WHERE expires_at <= ?")
  };

  function currentAgent(req) {
    const token = cookies(req)[COOKIE];
    if (!token) return null;
    return q.sessionAgent.get(auth.hashToken(token), Date.now()) || null;
  }
  function requireAgent(req) {
    const a = currentAgent(req);
    if (!a) throw new HttpError(401, "Connexion requise");
    return a;
  }
  function requireAdmin(req) {
    const a = requireAgent(req);
    if (a.role !== "admin") throw new HttpError(403, "Réservé aux administrateurs");
    return a;
  }
  // Un agent ne voit que les demandes de sa commune.
  function demandeVisible(agent, ref) {
    const d = q.getDemande.get(ref);
    if (!d || (agent.role !== "admin" && d.commune !== agent.commune)) throw new HttpError(404, "Demande introuvable");
    return d;
  }

  // ---------- Routes ----------
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    routes.push({ method, re, keys, handler });
  };

  route("GET", "/api/catalogue", () => ({ communes: COMMUNES, documents: DOCUMENTS.map(({ id, titre }) => ({ id, titre })), statuts: STATUTS, transitions: TRANSITIONS }));

  // --- Citoyens ---
  route("POST", "/api/demandes", async (req) => {
    const b = await readJson(req);
    const doc = str(b.doc, "document", { max: 60 });
    const commune = str(b.commune, "commune", { max: 60 });
    if (!DOCUMENTS.some((d) => d.id === doc)) throw new HttpError(400, "Document inconnu");
    if (!COMMUNES.includes(commune)) throw new HttpError(400, "Commune inconnue");
    const nom = str(b.nom, "nom", { max: 120 });
    const tel = str(b.tel, "téléphone", { max: 30 });
    if (digits(tel).length < 9) throw new HttpError(400, "Numéro de téléphone invalide");
    const motif = str(b.motif, "motif", { max: 500, required: false });
    const now = Date.now();
    const ref = newRef(db);
    tx(db, () => {
      q.insertDemande.run(ref, doc, commune, nom, tel, motif, now, now);
      q.insertHist.run(ref, "envoyee", "", null, now);
      sms.enfilerConfirmation(db, { ref, doc, commune, tel });
    });
    return [201, { ref, statut: "envoyee" }];
  });

  // Suivi public : il faut le numéro de suivi ET le téléphone utilisé pour la demande.
  route("GET", "/api/demandes/:ref", (req, p, url) => {
    const d = q.getDemande.get(p.ref);
    if (!d || !sameTel(d.tel, url.searchParams.get("tel"))) throw new HttpError(404, "Demande introuvable");
    return { ref: d.ref, doc: d.doc, commune: d.commune, statut: d.statut, created_at: d.created_at, updated_at: d.updated_at, historique: q.histPublic.all(d.ref) };
  });

  // --- Agents : session ---
  route("POST", "/api/agent/login", async (req) => {
    const b = await readJson(req);
    const email = str(b.email, "e-mail", { max: 200 }).toLowerCase();
    const password = typeof b.password === "string" ? b.password : "";
    const key = `${req.socket.remoteAddress}|${email}`;
    if (auth.tooManyAttempts(key)) throw new HttpError(429, "Trop de tentatives. Réessayez dans 15 minutes.");
    const a = q.agentByEmail.get(email);
    const ok = auth.verifyPassword(password, a ? a.password_hash : auth.DUMMY_HASH) && a && a.actif;
    if (!ok) { auth.recordFailure(key); throw new HttpError(401, "E-mail ou mot de passe incorrect"); }
    auth.clearFailures(key);
    q.purgeSessions.run(Date.now());
    const token = auth.newToken();
    q.insertSession.run(auth.hashToken(token), a.id, Date.now() + auth.SESSION_MS);
    return [200, { agent: publicAgent(a) }, { "Set-Cookie": sessionCookie(token, auth.SESSION_MS / 1000) }];
  });

  route("POST", "/api/agent/logout", (req) => {
    const token = cookies(req)[COOKIE];
    if (token) q.deleteSession.run(auth.hashToken(token));
    return [200, { ok: true }, { "Set-Cookie": sessionCookie("", 0) }];
  });

  route("GET", "/api/agent/me", (req) => ({ agent: publicAgent(requireAgent(req)) }));

  // --- Agents : demandes ---
  route("GET", "/api/agent/demandes", (req, p, url) => {
    const a = requireAgent(req);
    const where = [];
    const args = [];
    const commune = a.role === "admin" ? url.searchParams.get("commune") : a.commune;
    if (commune) { where.push("commune = ?"); args.push(commune); }
    const statut = url.searchParams.get("statut");
    if (statut) {
      if (!STATUTS[statut]) throw new HttpError(400, "Statut inconnu");
      where.push("statut = ?"); args.push(statut);
    }
    const doc = url.searchParams.get("doc");
    if (doc) { where.push("doc = ?"); args.push(doc); }
    const search = (url.searchParams.get("q") || "").trim().slice(0, 100);
    if (search) {
      where.push("(ref LIKE ? ESCAPE '\\' OR nom LIKE ? ESCAPE '\\' OR tel LIKE ? ESCAPE '\\')");
      const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      args.push(like, like, like);
    }
    const page = Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1);
    const size = 50;
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS n FROM demandes ${w}`).get(...args).n;
    const items = db.prepare(`SELECT * FROM demandes ${w} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / size)) };
  });

  route("GET", "/api/agent/demandes/:ref", (req, p) => {
    const d = demandeVisible(requireAgent(req), p.ref);
    return { ...d, historique: q.histAgent.all(d.ref), transitions: TRANSITIONS[d.statut], sms: sms.pourDemande(db, d.ref) };
  });

  route("POST", "/api/agent/demandes/:ref/statut", async (req, p) => {
    const a = requireAgent(req);
    const b = await readJson(req);
    const statut = str(b.statut, "statut", { max: 20 });
    const note = str(b.note, "note", { max: 500, required: false });
    const now = Date.now();
    const d = tx(db, () => {
      const cur = demandeVisible(a, p.ref);
      if (!(TRANSITIONS[cur.statut] || []).includes(statut)) {
        throw new HttpError(409, `Passage impossible de « ${STATUTS[cur.statut].label} » à « ${(STATUTS[statut] || {}).label || statut} »`);
      }
      if ((statut === "complement" || statut === "rejetee") && !note) {
        throw new HttpError(400, "Indiquez au citoyen les pièces manquantes ou le motif du rejet");
      }
      q.setStatut.run(statut, now, cur.ref);
      q.insertHist.run(cur.ref, statut, note, a.id, now);
      sms.enfiler(db, cur, statut, note);
      return q.getDemande.get(cur.ref);
    });
    return { ...d, historique: q.histAgent.all(d.ref), transitions: TRANSITIONS[d.statut], sms: sms.pourDemande(db, d.ref) };
  });

  route("GET", "/api/agent/stats", (req, p, url) => {
    const a = requireAgent(req);
    const commune = a.role === "admin" ? url.searchParams.get("commune") : a.commune;
    const w = commune ? "WHERE commune = ?" : "";
    const args = commune ? [commune] : [];
    const parStatut = Object.fromEntries(Object.keys(STATUTS).map((s) => [s, 0]));
    for (const r of db.prepare(`SELECT statut, COUNT(*) AS n FROM demandes ${w} GROUP BY statut`).all(...args)) parStatut[r.statut] = r.n;
    const parDocument = db.prepare(`SELECT doc, COUNT(*) AS n FROM demandes ${w} GROUP BY doc ORDER BY n DESC`).all(...args);
    // Délai moyen entre le dépôt et « prête à retirer ».
    const delai = db.prepare(`SELECT AVG(h.created_at - d.created_at) AS ms FROM demandes d
                              JOIN historique h ON h.ref = d.ref AND h.statut = 'prete' ${commune ? "WHERE d.commune = ?" : ""}`).get(...args).ms;
    return { commune: commune || null, total: Object.values(parStatut).reduce((x, y) => x + y, 0), parStatut, parDocument, delaiMoyenJours: delai == null ? null : Math.round((delai / 86400000) * 10) / 10 };
  });

  // --- Administration des comptes agents ---
  route("GET", "/api/admin/agents", (req) => {
    requireAdmin(req);
    return { items: db.prepare("SELECT * FROM agents ORDER BY commune, nom").all().map(publicAgent) };
  });

  route("POST", "/api/admin/agents", async (req) => {
    requireAdmin(req);
    const b = await readJson(req);
    const email = str(b.email, "e-mail", { max: 200 }).toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new HttpError(400, "E-mail invalide");
    const nom = str(b.nom, "nom", { max: 120 });
    const role = b.role === "admin" ? "admin" : "agent";
    const commune = role === "admin" ? null : str(b.commune, "commune", { max: 60 });
    if (commune && !COMMUNES.includes(commune)) throw new HttpError(400, "Commune inconnue");
    const password = typeof b.password === "string" ? b.password : "";
    if (password.length < 10) throw new HttpError(400, "Le mot de passe doit faire au moins 10 caractères");
    if (q.agentByEmail.get(email)) throw new HttpError(409, "Un compte existe déjà avec cet e-mail");
    const r = db.prepare("INSERT INTO agents (email, nom, role, commune, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .run(email, nom, role, commune, auth.hashPassword(password), Date.now());
    return [201, { agent: publicAgent(db.prepare("SELECT * FROM agents WHERE id = ?").get(r.lastInsertRowid)) }];
  });

  route("PATCH", "/api/admin/agents/:id", async (req, p) => {
    const admin = requireAdmin(req);
    const b = await readJson(req);
    const id = Number(p.id);
    const a = db.prepare("SELECT * FROM agents WHERE id = ?").get(id);
    if (!a) throw new HttpError(404, "Agent introuvable");
    tx(db, () => {
      if (typeof b.actif === "boolean") {
        if (id === admin.id && !b.actif) throw new HttpError(400, "Vous ne pouvez pas désactiver votre propre compte");
        db.prepare("UPDATE agents SET actif = ? WHERE id = ?").run(b.actif ? 1 : 0, id);
        if (!b.actif) db.prepare("DELETE FROM sessions WHERE agent_id = ?").run(id);
      }
      if (typeof b.password === "string") {
        if (b.password.length < 10) throw new HttpError(400, "Le mot de passe doit faire au moins 10 caractères");
        db.prepare("UPDATE agents SET password_hash = ? WHERE id = ?").run(auth.hashPassword(b.password), id);
        db.prepare("DELETE FROM sessions WHERE agent_id = ?").run(id);
      }
    });
    return { agent: publicAgent(db.prepare("SELECT * FROM agents WHERE id = ?").get(id)) };
  });

  // --- Administration : suivi des SMS ---
  route("GET", "/api/admin/sms", (req) => {
    requireAdmin(req);
    return { fournisseur: options.smsFournisseur || "aucun (envoi désactivé)", ...sms.etat(db) };
  });

  route("POST", "/api/admin/sms/:id/renvoyer", (req, p) => {
    requireAdmin(req);
    if (!sms.renvoyer(db, Number(p.id))) throw new HttpError(404, "SMS introuvable ou déjà envoyé");
    return { ok: true };
  });

  // ---------- Fichiers statiques ----------
  function serveStatic(req, res, pathname) {
    const prefix = pathname === "/agent" || pathname.startsWith("/agent/") ? "/agent" : "";
    if (pathname === "/agent") { res.writeHead(301, { Location: "/agent/" }); return res.end(); }
    const base = STATIC[prefix];
    let rel = decodeURIComponent(pathname.slice(prefix.length));
    if (rel.endsWith("/")) rel += "index.html";
    const file = path.normalize(path.join(base, rel));
    if (!file.startsWith(base + path.sep)) { res.writeHead(403); return res.end(); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Introuvable"); }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(file)] || "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
        ...(prefix === "/agent" ? { "X-Frame-Options": "DENY", "Cache-Control": "no-cache" } : {})
      });
      res.end(req.method === "HEAD" ? undefined : data);
    });
  }

  // ---------- Point d'entrée ----------
  // L'application mobile (Capacitor) appelle l'API depuis l'origine https://localhost.
  // Seules les routes publiques des citoyens lui sont ouvertes ; l'espace agents reste fermé.
  const corsOrigins = new Set((options.corsOrigins ?? process.env.CORS_ORIGINS ?? "https://localhost,capacitor://localhost")
    .split(",").map((o) => o.trim()).filter(Boolean));
  const routePublique = (p) => p === "/api/catalogue" || p === "/api/demandes" || p.startsWith("/api/demandes/");

  return async function handler(req, res) {
    const url = new URL(req.url, "http://localhost");
    const origin = req.headers.origin;
    if (origin && corsOrigins.has(origin) && routePublique(url.pathname)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      if (req.method === "OPTIONS") {
        res.writeHead(204, { "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400" });
        return res.end();
      }
    }
    try {
      if (url.pathname.startsWith("/api/")) {
        for (const r of routes) {
          if (r.method !== req.method) continue;
          const m = url.pathname.match(r.re);
          if (!m) continue;
          const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
          const out = await r.handler(req, params, url);
          if (Array.isArray(out)) return send(res, out[0], out[1], out[2]);
          return send(res, 200, out);
        }
        throw new HttpError(404, "Route inconnue");
      }
      if (req.method !== "GET" && req.method !== "HEAD") throw new HttpError(405, "Méthode non autorisée");
      return serveStatic(req, res, url.pathname);
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.message });
      console.error(e);
      return send(res, 500, { error: "Erreur interne" });
    }
  };
}

function createServer(db, options) {
  return http.createServer(createApp(db, options));
}

module.exports = { createServer, createApp, HttpError };
