// Serveur HTTP : API citoyens, API agents et fichiers statiques. Aucune dépendance externe.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { tx } = require("./db");
const auth = require("./auth");
const sms = require("./sms");
const paiements = require("./paiements");
const pdf = require("./pdf");
const {
  COMMUNES, DOCUMENTS, SERVICES, STATUTS, TRANSITIONS,
  docParId, docTitre, serviceDe, transitionsPour, ajouterJoursOuvrables
} = require("./catalogue");

const ROOT = path.join(__dirname, "..");
const STATIC = { "/agent": path.join(ROOT, "agent"), "": path.join(ROOT, "app") };
const MIME = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png"
};
const COOKIE = "mdc_session";
const MAX_BODY = 10 * 1024;
const MAX_PIECE = 5 * 1024 * 1024;
const MAX_PIECES = 6;
const MAX_BODY_PIECE = Math.ceil(MAX_PIECE * 4 / 3) + 10 * 1024; // fichier en base64
// Type reconnu d'après les premiers octets, jamais d'après ce qu'annonce le client.
const SIGNATURES = [
  ["application/pdf", Buffer.from("%PDF-")],
  ["image/jpeg", Buffer.from([0xff, 0xd8, 0xff])],
  ["image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47])]
];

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

// Code imprimé sur le PDF pour vérifier son authenticité.
const newCode = () => crypto.randomBytes(8).toString("hex").toUpperCase().match(/.{4}/g).join("-");

// Informations du document saisies par le citoyen ou corrigées par l'agent.
function lireChamps(doc, source, { agent = false } = {}) {
  const src = source && typeof source === "object" ? source : {};
  const out = {};
  for (const c of doc.champs || []) {
    if (c.agent && !agent) continue;
    const v = str(src[c.id], c.label, { max: 200, required: !!c.requis });
    if (v && c.type === "date" && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(Date.parse(v)) || Date.parse(v) > Date.now())) {
      throw new HttpError(400, `Date invalide : ${c.label}`);
    }
    if (v && c.choix && !c.choix.includes(v)) throw new HttpError(400, `Valeur invalide : ${c.label}`);
    out[c.id] = v;
  }
  return out;
}

const fichier = (data, type, nom) => ({
  fichier: data,
  headers: {
    "Content-Type": type,
    "Content-Disposition": `attachment; filename="${nom.replace(/[^\w.-]/g, "_")}"`,
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  }
});

function send(res, status, body, headers = {}) {
  const data = body === undefined ? "" : JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...headers
  });
  res.end(data);
}

function readJson(req, max = MAX_BODY) {
  return new Promise((resolve, reject) => {
    if (!/^application\/json\b/i.test(req.headers["content-type"] || "")) {
      return reject(new HttpError(415, "Content-Type attendu : application/json"));
    }
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > max) { reject(new HttpError(413, "Requête trop volumineuse")); req.destroy(); }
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

const publicAgent = (a) => ({ id: a.id, email: a.email, nom: a.nom, role: a.role, commune: a.commune, service: a.service, actif: !!a.actif });

// ---------- Application ----------
function createApp(db, options = {}) {
  const caisse = options.paiement || paiements.simulation;
  const q = {
    insertDemande: db.prepare(`INSERT INTO demandes (ref, doc, commune, nom, tel, motif, statut, created_at, updated_at, service, champs, echeance)
                               VALUES (?, ?, ?, ?, ?, ?, 'envoyee', ?, ?, ?, ?, ?)`),
    pieces: db.prepare("SELECT id, nom, type, taille, created_at FROM pieces WHERE ref = ? ORDER BY id"),
    insertPiece: db.prepare("INSERT INTO pieces (ref, nom, type, taille, contenu, created_at) VALUES (?, ?, ?, ?, ?, ?)"),
    paiement: db.prepare("SELECT montant, devise, operateur, numero, transaction_id, fournisseur, created_at FROM paiements WHERE ref = ?"),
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
  // Un agent ne voit que les demandes de sa commune et de son service.
  function demandeVisible(agent, ref) {
    const d = q.getDemande.get(ref);
    if (!d || (agent.role !== "admin" && (d.commune !== agent.commune || (agent.service && d.service !== agent.service)))) {
      throw new HttpError(404, "Demande introuvable");
    }
    return d;
  }
  // Le citoyen prouve que la demande est la sienne avec son téléphone.
  function demandeCitoyen(ref, tel) {
    const d = q.getDemande.get(ref);
    if (!d || !sameTel(d.tel, tel)) throw new HttpError(404, "Demande introuvable");
    return d;
  }
  const ficheAgent = (d) => ({
    ...d,
    champs: JSON.parse(d.champs),
    acte: undefined,
    historique: q.histAgent.all(d.ref),
    pieces: q.pieces.all(d.ref),
    paiement: q.paiement.get(d.ref) || null,
    transitions: transitionsPour(d),
    sms: sms.pourDemande(db, d.ref)
  });
  // Restriction des listes et statistiques à la commune et au service de l'agent.
  function perimetre(a, url) {
    const commune = a.role === "admin" ? url.searchParams.get("commune") : a.commune;
    const service = a.role === "admin" ? url.searchParams.get("service") : a.service;
    const where = [];
    const args = [];
    if (commune) { where.push("d.commune = ?"); args.push(commune); }
    if (service) { where.push("d.service = ?"); args.push(service); }
    return { commune: commune || null, service: service || null, where, args };
  }

  // ---------- Routes ----------
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp("^" + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), "([^/]+)")) + "$");
    routes.push({ method, re, keys, handler });
  };

  route("GET", "/api/catalogue", () => ({ communes: COMMUNES, documents: DOCUMENTS, services: SERVICES, statuts: STATUTS, transitions: TRANSITIONS, operateurs: paiements.OPERATEURS }));

  // --- Citoyens ---
  route("POST", "/api/demandes", async (req) => {
    const b = await readJson(req);
    const doc = str(b.doc, "document", { max: 60 });
    const commune = str(b.commune, "commune", { max: 60 });
    const fiche = docParId(doc);
    if (!fiche) throw new HttpError(400, "Document inconnu");
    if (!COMMUNES.includes(commune)) throw new HttpError(400, "Commune inconnue");
    const nom = str(b.nom, "nom", { max: 120 });
    const tel = str(b.tel, "téléphone", { max: 30 });
    if (digits(tel).length < 9) throw new HttpError(400, "Numéro de téléphone invalide");
    const motif = str(b.motif, "motif", { max: 500, required: false });
    const champs = fiche.enLigne ? lireChamps(fiche, b.champs) : {};
    const now = Date.now();
    const ref = newRef(db);
    const echeance = fiche.delai ? ajouterJoursOuvrables(now, fiche.delai[1]) : null;
    tx(db, () => {
      q.insertDemande.run(ref, doc, commune, nom, tel, motif, now, now, serviceDe(doc), JSON.stringify(champs), echeance);
      q.insertHist.run(ref, "envoyee", "", null, now);
      sms.enfilerConfirmation(db, { ref, doc, commune, tel });
    });
    return [201, { ref, statut: "envoyee", echeance }];
  });

  // Suivi public : il faut le numéro de suivi ET le téléphone utilisé pour la demande.
  route("GET", "/api/demandes/:ref", (req, p, url) => {
    const d = demandeCitoyen(p.ref, url.searchParams.get("tel"));
    return {
      ref: d.ref, doc: d.doc, commune: d.commune, service: d.service, statut: d.statut, echeance: d.echeance, paye: !!d.paye_at,
      created_at: d.created_at, updated_at: d.updated_at, historique: q.histPublic.all(d.ref), pieces: q.pieces.all(d.ref).length
    };
  });

  // Envoi d'un justificatif (PDF, JPEG ou PNG encodé en base64).
  route("POST", "/api/demandes/:ref/pieces", async (req, p) => {
    const b = await readJson(req, MAX_BODY_PIECE);
    const d = demandeCitoyen(p.ref, b.tel);
    if (!["envoyee", "traitement", "complement"].includes(d.statut)) throw new HttpError(409, "Ce dossier n'accepte plus de pièces");
    const nom = str(b.nom, "nom du fichier", { max: 120 });
    const contenu = Buffer.from(typeof b.contenu === "string" ? b.contenu : "", "base64");
    if (contenu.length > MAX_PIECE) throw new HttpError(413, "Fichier trop volumineux (5 Mo maximum)");
    const type = (SIGNATURES.find(([, s]) => contenu.subarray(0, s.length).equals(s)) || [])[0];
    if (!type) throw new HttpError(400, "Format accepté : PDF, JPEG ou PNG");
    tx(db, () => {
      if (q.pieces.all(d.ref).length >= MAX_PIECES) throw new HttpError(409, `Maximum ${MAX_PIECES} fichiers par dossier`);
      const now = Date.now();
      q.insertPiece.run(d.ref, nom, type, contenu.length, contenu, now);
      // Un dossier incomplet repart en traitement dès réception d'une pièce.
      if (d.statut === "complement") {
        q.setStatut.run("traitement", now, d.ref);
        q.insertHist.run(d.ref, "traitement", "Pièces reçues du citoyen", null, now);
      }
    });
    return [201, { pieces: q.pieces.all(d.ref).length }];
  });

  route("POST", "/api/demandes/:ref/paiement", async (req, p) => {
    const b = await readJson(req);
    const d = demandeCitoyen(p.ref, b.tel);
    const fiche = docParId(d.doc);
    const verifier = (cur) => {
      if (!fiche || !fiche.enLigne) throw new HttpError(409, "Ce document ne se paie pas en ligne");
      if (cur.paye_at) throw new HttpError(409, "Ce document est déjà payé");
      if (cur.statut !== "prete") throw new HttpError(409, "Le paiement se fait quand le document est prêt");
    };
    verifier(d);
    const operateur = str(b.operateur, "opérateur", { max: 20 });
    if (!Object.hasOwn(paiements.OPERATEURS, operateur)) throw new HttpError(400, "Opérateur inconnu");
    const numero = digits(str(b.numero, "numéro à débiter", { max: 30 }));
    if (numero.length < 9) throw new HttpError(400, "Numéro à débiter invalide");
    const r = await caisse.debiter({ montant: fiche.frais, devise: "CDF", operateur, numero, ref: d.ref });
    if (!r.reussi) throw new HttpError(402, r.motif);
    tx(db, () => {
      const cur = q.getDemande.get(d.ref);
      verifier(cur);
      const now = Date.now();
      db.prepare("INSERT INTO paiements (ref, montant, operateur, numero, transaction_id, fournisseur, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(d.ref, fiche.frais, operateur, `******${numero.slice(-3)}`, r.transactionId, caisse.name, now);
      db.prepare("UPDATE demandes SET paye_at = ?, updated_at = ? WHERE ref = ?").run(now, now, d.ref);
      q.insertHist.run(d.ref, "prete", `Paiement reçu : ${fiche.frais} FC (${paiements.OPERATEURS[operateur]})`, null, now);
      sms.enfilerPaiement(db, cur, fiche.frais);
    });
    return { paye: true, recu: q.paiement.get(d.ref), simulation: !!caisse.simulation };
  });

  route("GET", "/api/demandes/:ref/pdf", (req, p, url) => {
    const d = demandeCitoyen(p.ref, url.searchParams.get("tel"));
    if (!d.acte || !["prete", "retiree"].includes(d.statut)) throw new HttpError(409, "Le document n'est pas encore prêt");
    if (!d.paye_at) throw new HttpError(402, "Paiement requis avant le téléchargement");
    const data = pdf.document(JSON.parse(d.acte), { specimen: !!caisse.simulation });
    if (d.statut === "prete") {
      tx(db, () => {
        const now = Date.now();
        q.setStatut.run("retiree", now, d.ref);
        q.insertHist.run(d.ref, "retiree", "Document téléchargé", null, now);
      });
    }
    return fichier(data, "application/pdf", `${d.doc}-${d.ref}.pdf`);
  });

  // Vérification publique d'un PDF par un tiers (école, employeur, ambassade…).
  route("GET", "/api/verifier/:code", (req, p) => {
    const d = db.prepare("SELECT ref, doc, commune, acte, paye_at FROM demandes WHERE code_verif = ?").get(p.code.trim().toUpperCase());
    if (!d || !d.acte || !d.paye_at) throw new HttpError(404, "Aucun document ne correspond à ce code");
    const acte = JSON.parse(d.acte);
    return { ref: d.ref, document: docTitre(d.doc), commune: d.commune, personne: acte.lignes[0][1], delivre_at: acte.delivre_at, specimen: !!caisse.simulation };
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
    const { where, args } = perimetre(requireAgent(req), url);
    const statut = url.searchParams.get("statut");
    if (statut) {
      if (!STATUTS[statut]) throw new HttpError(400, "Statut inconnu");
      where.push("d.statut = ?"); args.push(statut);
    }
    const doc = url.searchParams.get("doc");
    if (doc) { where.push("d.doc = ?"); args.push(doc); }
    const search = (url.searchParams.get("q") || "").trim().slice(0, 100);
    if (search) {
      where.push("(ref LIKE ? ESCAPE '\\' OR nom LIKE ? ESCAPE '\\' OR tel LIKE ? ESCAPE '\\')");
      const like = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
      args.push(like, like, like);
    }
    const page = Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1);
    const size = 50;
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const total = db.prepare(`SELECT COUNT(*) AS n FROM demandes d ${w}`).get(...args).n;
    const items = db.prepare(`SELECT ref, doc, commune, service, nom, tel, statut, echeance, paye_at, created_at FROM demandes d ${w} ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(...args, size, (page - 1) * size);
    return { items, total, page, pages: Math.max(1, Math.ceil(total / size)) };
  });

  route("GET", "/api/agent/demandes/:ref", (req, p) => ficheAgent(demandeVisible(requireAgent(req), p.ref)));

  route("GET", "/api/agent/demandes/:ref/pieces/:id", (req, p) => {
    const d = demandeVisible(requireAgent(req), p.ref);
    const piece = db.prepare("SELECT * FROM pieces WHERE id = ? AND ref = ?").get(Number(p.id), d.ref);
    if (!piece) throw new HttpError(404, "Pièce introuvable");
    return fichier(Buffer.from(piece.contenu), piece.type, piece.nom);
  });

  route("POST", "/api/agent/demandes/:ref/statut", async (req, p) => {
    const a = requireAgent(req);
    const b = await readJson(req);
    const statut = str(b.statut, "statut", { max: 20 });
    let note = str(b.note, "note", { max: 500, required: false });
    const now = Date.now();
    const d = tx(db, () => {
      const cur = demandeVisible(a, p.ref);
      if (!transitionsPour(cur).includes(statut)) {
        throw new HttpError(409, `Passage impossible de « ${STATUTS[cur.statut].label} » à « ${(STATUTS[statut] || {}).label || statut} »`);
      }
      const fiche = docParId(cur.doc);
      if (statut === "complement" && Array.isArray(b.manquants) && b.manquants.length) {
        const manquants = fiche.pieces.filter((x) => b.manquants.includes(x));
        if (manquants.length) note = [`Pièces manquantes : ${manquants.join(" ; ")}.`, note].filter(Boolean).join(" ");
      }
      if ((statut === "complement" || statut === "rejetee") && !note) {
        throw new HttpError(400, "Indiquez au citoyen les pièces manquantes ou le motif du rejet");
      }
      // Validation d'un document en ligne : l'agent confirme chaque information, qui est figée.
      if (statut === "prete" && fiche.enLigne) {
        const champs = lireChamps(fiche, { ...JSON.parse(cur.champs), ...b.champs }, { agent: true });
        const code = newCode();
        const acte = {
          titre: fiche.titre, commune: cur.commune, ref: cur.ref, code, delivre_at: now,
          service: SERVICES[cur.service].titre, responsable: SERVICES[cur.service].responsable, signataire: a.nom,
          lignes: fiche.champs.map((c) => [c.label, c.type === "date" && champs[c.id] ? champs[c.id].split("-").reverse().join("/") : champs[c.id]])
        };
        db.prepare("UPDATE demandes SET champs = ?, acte = ?, code_verif = ? WHERE ref = ?")
          .run(JSON.stringify(champs), JSON.stringify(acte), code, cur.ref);
      } else if (cur.acte) {
        db.prepare("UPDATE demandes SET acte = NULL, code_verif = NULL WHERE ref = ?").run(cur.ref);
      }
      q.setStatut.run(statut, now, cur.ref);
      q.insertHist.run(cur.ref, statut, note, a.id, now);
      sms.enfiler(db, cur, statut, note);
      return q.getDemande.get(cur.ref);
    });
    return ficheAgent(d);
  });

  route("GET", "/api/agent/stats", (req, p, url) => {
    const { commune, service, where, args } = perimetre(requireAgent(req), url);
    const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const et = where.length ? `AND ${where.join(" AND ")}` : "";
    const parStatut = Object.fromEntries(Object.keys(STATUTS).map((s) => [s, 0]));
    for (const r of db.prepare(`SELECT d.statut, COUNT(*) AS n FROM demandes d ${w} GROUP BY d.statut`).all(...args)) parStatut[r.statut] = r.n;
    const parDocument = db.prepare(`SELECT d.doc, COUNT(*) AS n FROM demandes d ${w} GROUP BY d.doc ORDER BY n DESC`).all(...args);
    // Délai moyen entre le dépôt et la première fois « prête ».
    const delai = db.prepare(`SELECT AVG(h.t - d.created_at) AS ms FROM demandes d
      JOIN (SELECT ref, MIN(created_at) AS t FROM historique WHERE statut = 'prete' GROUP BY ref) h ON h.ref = d.ref ${w}`).get(...args).ms;
    const enRetard = db.prepare(`SELECT COUNT(*) AS n FROM demandes d
      WHERE d.statut IN ('envoyee', 'traitement') AND d.echeance < ? ${et}`).get(Date.now(), ...args).n;
    const recettes = db.prepare(`SELECT COALESCE(SUM(p.montant), 0) AS n FROM paiements p JOIN demandes d ON d.ref = p.ref ${w}`).get(...args).n;
    return {
      commune, service, total: Object.values(parStatut).reduce((x, y) => x + y, 0), parStatut, parDocument, enRetard, recettes,
      delaiMoyenJours: delai == null ? null : Math.round((delai / 86400000) * 10) / 10
    };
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
    const service = role === "admin" || !b.service ? null : str(b.service, "service", { max: 20 });
    if (service && !Object.hasOwn(SERVICES, service)) throw new HttpError(400, "Service inconnu");
    const password = typeof b.password === "string" ? b.password : "";
    if (password.length < 10) throw new HttpError(400, "Le mot de passe doit faire au moins 10 caractères");
    if (q.agentByEmail.get(email)) throw new HttpError(409, "Un compte existe déjà avec cet e-mail");
    const r = db.prepare("INSERT INTO agents (email, nom, role, commune, service, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(email, nom, role, commune, service, auth.hashPassword(password), Date.now());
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
  return async function handler(req, res) {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) {
        for (const r of routes) {
          if (r.method !== req.method) continue;
          const m = url.pathname.match(r.re);
          if (!m) continue;
          const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
          const out = await r.handler(req, params, url);
          if (Array.isArray(out)) return send(res, out[0], out[1], out[2]);
          if (out.fichier) { res.writeHead(200, out.headers); return res.end(out.fichier); }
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
