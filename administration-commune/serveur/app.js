// Serveur web : API citoyens, API agents et pages. Aucune dépendance externe.
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { hacher, verifier } = require("./db");
const pdf = require("./pdf");
const { attestationNaissance, certificatBonneVie } = require("./modeles");
const { SERVICES, DOCUMENTS, STATUTS, TRANSITIONS, OPERATEURS } = require("./documents");

const SITE = path.join(__dirname, "..", "site");
const PAGES = {
  "/": ["index.html", "text/html"], "/agent": ["agent.html", "text/html"],
  ...Object.fromEntries(["index", "naissance", "deces", "bonne-vie", "suivi", "verifier", "agent", "securite", "inscription", "connexion", "mon-compte", "comptes", "documentation"].map((p) => [`/${p}.html`, [`${p}.html`, "text/html"]])), "/style.css": ["style.css", "text/css"],
  "/drapeau.svg": ["drapeau.svg", "image/svg+xml"], "/armoiries.jpg": ["armoiries.jpg", "image/jpeg"], "/citoyen.js": ["citoyen.js", "text/javascript"], "/agent.js": ["agent.js", "text/javascript"],
  "/documents.js": ["../serveur/documents.js", "text/javascript"], "/securite.js": ["securite.js", "text/javascript"], "/comptes.js": ["comptes.js", "text/javascript"],
  "/installer.js": ["installer.js", "text/javascript"], "/armoiries.js": ["armoiries.js", "text/javascript"], "/sw.js": ["sw.js", "application/javascript"],
  "/manifest.webmanifest": ["manifest.webmanifest", "application/manifest+json"],
  "/icone-192.png": ["icone-192.png", "image/png"], "/icone-512.png": ["icone-512.png", "image/png"],
  "/mcd.png": ["mcd.png", "image/png"], "/mld.png": ["mld.png", "image/png"], "/mod.png": ["mod.png", "image/png"], "/mpd.png": ["mpd.png", "image/png"]
};
const MAX_PIECE = 5 * 1024 * 1024;
const SIGNATURES = { "application/pdf": "25504446", "image/jpeg": "ffd8ff", "image/png": "89504e47" };
const FAUX = hacher("mot de passe inexistant");
const FAUX_CITOYEN = hacherMotDePasse("mot de passe inexistant");

class Erreur extends Error { constructor(code, message) { super(message); this.code = code; } }
const sha = (s) => crypto.createHash("sha256").update(s).digest("hex");
const hexa = (n) => crypto.randomBytes(n).toString("hex").toUpperCase();
const chiffres = (s) => String(s || "").replace(/\D/g, "");

// Les caractères utilisés pour injecter du code (XSS) ne sont jamais acceptés dans un champ.
const SUSPECT = /<|>|javascript:/i;
function texte(v, nom, requis = true, max = 200) {
  const s = typeof v === "string" ? v.trim() : "";
  if (requis && !s) throw new Erreur(400, `Champ obligatoire : ${nom}`);
  if (s.length > max) throw new Erreur(400, `Champ trop long : ${nom}`);
  if (SUSPECT.test(s)) { console.warn(`[sécurité] caractères interdits dans le champ « ${nom} »`); throw new Erreur(400, `Caractères non autorisés : ${nom}`); }
  return s;
}
function lireChamps(doc, source, agent) {
  const out = {};
  for (const c of doc.champs) {
    if (c.agent && !agent) continue;
    const v = texte((source || {})[c.id], c.label, !!c.requis);
    if (v && c.type === "date" && !(/^\d{4}-\d{2}-\d{2}$/.test(v) && Date.parse(v) <= Date.now())) throw new Erreur(400, `Date invalide : ${c.label}`);
    if (v && c.choix && !c.choix.includes(v)) throw new Erreur(400, `Valeur invalide : ${c.label}`);
    out[c.id] = v;
  }
  return out;
}
function joursOuvrables(depart, n) {
  const d = new Date(depart);
  while (n > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) n--; }
  return d.getTime();
}
function hacherMotDePasse(mdp, sel = crypto.randomBytes(16)) {
  return `${sel.toString("hex")}:${crypto.scryptSync(mdp, sel, 64).toString("hex")}`;
}
function verifierMotDePasse(mdp, empreinte) {
  const [selHex] = String(empreinte).split(":");
  if (!selHex) return false;
  const calcule = hacherMotDePasse(mdp, Buffer.from(selHex, "hex"));
  return calcule.length === empreinte.length && crypto.timingSafeEqual(Buffer.from(calcule), Buffer.from(empreinte));
}

function corps(req) {
  return new Promise((ok, ko) => {
    if (!String(req.headers["content-type"]).startsWith("application/json")) return ko(new Erreur(415, "JSON attendu"));
    const max = req.url === "/api/pieces" ? MAX_PIECE * 1.4 : 20000;
    const morceaux = [];
    let taille = 0;
    req.on("data", (m) => { taille += m.length; if (taille <= max) morceaux.push(m); });
    req.on("end", () => {
      if (taille > max) return ko(new Erreur(413, "Envoi trop volumineux"));
      try { ok(JSON.parse(Buffer.concat(morceaux).toString("utf8")) || {}); } catch { ko(new Erreur(400, "JSON invalide")); }
    });
  });
}

function creerServeur(db, { commune = "Commune de démonstration", bourgmestre = "", urlPublique = "http://localhost:3000" } = {}) {
  db.exec("PRAGMA foreign_keys = ON");
  const echecs = new Map();
  const trouver = (ref) => db.prepare("SELECT * FROM demandes WHERE ref = ?").get(String(ref || "").trim().toUpperCase());
  const historique = (ref, statut, message = "", agent = null) =>
    db.prepare("INSERT INTO historique (ref, statut, message, agent_id, date) VALUES (?, ?, ?, ?, ?)").run(ref, statut, message, agent, Date.now());
  const changer = (ref, statut) => {
    db.prepare("UPDATE demandes SET statut = ? WHERE ref = ?").run(statut, ref);
    if (["prete", "delivree"].includes(statut)) db.prepare("UPDATE demandes SET vu_citoyen = 0 WHERE ref = ? AND citoyen_id IS NOT NULL").run(ref);
  };

  // Le citoyen prouve que la demande est la sienne : numéro de suivi ET téléphone.
  function aMoi(b) {
    const d = trouver(b.ref);
    if (!d || chiffres(d.telephone).slice(-9) !== chiffres(b.telephone).slice(-9)) throw new Erreur(404, "Demande introuvable");
    return d;
  }
  const vueCitoyen = (d) => ({
    ref: d.ref, document: d.document, service: d.service, statut: d.statut, date_limite: d.date_limite, paye: !!d.paye_le,
    pieces: db.prepare("SELECT COUNT(*) AS n FROM pieces WHERE ref = ?").get(d.ref).n,
    historique: db.prepare("SELECT statut, message, date FROM historique WHERE ref = ? ORDER BY id").all(d.ref)
  });
  const vueAgent = (d) => ({
    ...d, acte: undefined, informations: JSON.parse(d.informations), transitions: TRANSITIONS[d.statut],
    pieces: db.prepare("SELECT id, nom FROM pieces WHERE ref = ? ORDER BY id").all(d.ref),
    historique: db.prepare("SELECT h.statut, h.message, h.date, a.nom AS agent FROM historique h LEFT JOIN agents a ON a.id = h.agent_id WHERE h.ref = ? ORDER BY h.id").all(d.ref)
  });

  function citoyenConnecte(req) {
    const jeton = /(?:^|;\s*)session_citoyen=([^;]+)/.exec(req.headers.cookie || "")?.[1];
    const c = jeton && db.prepare("SELECT c.* FROM sessions_citoyens s JOIN citoyens c ON c.id = s.citoyen_id WHERE s.jeton = ? AND s.expire_le > ?").get(sha(jeton), Date.now());
    if (!c) throw new Erreur(401, "Connexion requise");
    return c;
  }
  const emailValide = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);

  function requirePrincipal(req) {
    const a = agentConnecte(req);
    if (!a.principal) throw new Erreur(403, "Réservé au compte principal");
    return a;
  }
  function agentConnecte(req) {
    const jeton = /(?:^|;\s*)session=([^;]+)/.exec(req.headers.cookie || "")?.[1];
    const a = jeton && db.prepare("SELECT a.* FROM sessions s JOIN agents a ON a.id = s.agent_id WHERE s.jeton = ? AND s.expire_le > ?").get(sha(jeton), Date.now());
    if (!a) throw new Erreur(401, "Connexion requise");
    return a;
  }
  // Un agent ne voit que les demandes de son service.
  function duService(agent, ref) {
    const d = trouver(ref);
    if (!d || (agent.service !== "admin" && d.service !== agent.service)) throw new Erreur(404, "Demande introuvable");
    return d;
  }

  const routes = {
    "POST /api/compte/inscription": async (req) => {
      const b = await corps(req);
      const email = texte(b.email, "e-mail").toLowerCase();
      if (!emailValide(email)) throw new Erreur(400, "E-mail invalide");
      const nom = texte(b.nom, "votre nom");
      const telephone = texte(b.telephone, "téléphone", true, 30);
      if (chiffres(telephone).length < 9) throw new Erreur(400, "Numéro de téléphone invalide");
      if (!b.motDePasse || String(b.motDePasse).length < 8) throw new Erreur(400, "Mot de passe : 8 caractères au minimum");
      if (db.prepare("SELECT 1 FROM citoyens WHERE email = ?").get(email)) throw new Erreur(409, "Un compte existe déjà avec cet e-mail");
      const r = db.prepare("INSERT INTO citoyens (email, nom, telephone, mot_de_passe, cree_le) VALUES (?, ?, ?, ?, ?)")
        .run(email, nom, telephone, hacherMotDePasse(String(b.motDePasse).trim()), Date.now());
      const jeton = crypto.randomBytes(32).toString("base64url");
      db.prepare("INSERT INTO sessions_citoyens (jeton, citoyen_id, expire_le) VALUES (?, ?, ?)").run(sha(jeton), r.lastInsertRowid, Date.now() + 30 * 86400000);
      return { citoyen: { nom, email, telephone }, cookie: `session_citoyen=${jeton}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000` };
    },

    "POST /api/compte/connexion": async (req) => {
      const b = await corps(req);
      const email = texte(b.email, "e-mail").toLowerCase();
      const cle = `${req.socket.remoteAddress}|citoyen|${email}`;
      const e = echecs.get(cle);
      if (e && e.n >= 5 && Date.now() - e.debut < 900000) throw new Erreur(429, "Trop d'essais, réessayez dans 15 minutes");
      const c = db.prepare("SELECT * FROM citoyens WHERE email = ?").get(email);
      if (!verifier(String(b.motDePasse || "").trim(), c ? c.mot_de_passe : FAUX_CITOYEN) || !c) {
        const n = (e && Date.now() - e.debut < 900000 ? e.n : 0) + 1;
        echecs.set(cle, e && Date.now() - e.debut < 900000 ? { n, debut: e.debut } : { n: 1, debut: Date.now() });
        console.warn(`[sécurité] connexion citoyen refusée : ${email} depuis ${req.socket.remoteAddress} (essai ${n})`);
        throw new Erreur(401, "E-mail ou mot de passe incorrect");
      }
      echecs.delete(cle);
      const jeton = crypto.randomBytes(32).toString("base64url");
      db.prepare("INSERT INTO sessions_citoyens (jeton, citoyen_id, expire_le) VALUES (?, ?, ?)").run(sha(jeton), c.id, Date.now() + 30 * 86400000);
      return { citoyen: { nom: c.nom, email: c.email, telephone: c.telephone }, cookie: `session_citoyen=${jeton}; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000` };
    },

    "POST /api/compte/deconnexion": (req) => {
      const jeton = /(?:^|;\s*)session_citoyen=([^;]+)/.exec(req.headers.cookie || "")?.[1];
      if (jeton) db.prepare("DELETE FROM sessions_citoyens WHERE jeton = ?").run(sha(jeton));
      return { ok: true, cookie: "session_citoyen=; Path=/; Max-Age=0" };
    },

    "GET /api/compte/moi": (req) => { const c = citoyenConnecte(req); return { citoyen: { nom: c.nom, email: c.email, telephone: c.telephone } }; },

    "GET /api/compte/demandes": (req) => {
      const c = citoyenConnecte(req);
      return { demandes: db.prepare("SELECT ref, document, statut, date_limite, paye_le, creee_le, vu_citoyen FROM demandes WHERE citoyen_id = ? ORDER BY creee_le DESC").all(c.id) };
    },
    "GET /api/compte/notifications": (req) => {
      const c = citoyenConnecte(req);
      const { n } = db.prepare("SELECT COUNT(*) AS n FROM demandes WHERE citoyen_id = ? AND vu_citoyen = 0").get(c.id);
      return { nonLues: n };
    },
    "POST /api/compte/notifications/vues": (req) => {
      const c = citoyenConnecte(req);
      db.prepare("UPDATE demandes SET vu_citoyen = 1 WHERE citoyen_id = ?").run(c.id);
      return {};
    },

    "GET /api/catalogue": () => ({ commune, services: SERVICES, documents: DOCUMENTS, statuts: STATUTS, operateurs: OPERATEURS }),

    "POST /api/demandes": async (req) => {
      const b = await corps(req);
      if (!Object.hasOwn(DOCUMENTS, b.document)) throw new Erreur(400, "Document inconnu");
      const doc = DOCUMENTS[b.document];
      const nom = texte(b.nom, "votre nom");
      const tel = texte(b.telephone, "téléphone", true, 30);
      if (chiffres(tel).length < 9) throw new Erreur(400, "Numéro de téléphone invalide");
      const infos = lireChamps(doc, b.informations, false);
      const ref = `AC-${hexa(4)}`;
      let citoyenId = null;
      try { citoyenId = citoyenConnecte(req).id; } catch { /* demande possible sans compte */ }
      db.prepare("INSERT INTO demandes (ref, document, service, nom, telephone, citoyen_id, informations, date_limite, creee_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(ref, b.document, doc.service, nom, tel, citoyenId, JSON.stringify(infos), joursOuvrables(Date.now(), doc.delai[1]), Date.now());
      historique(ref, "recue");
      return vueCitoyen(trouver(ref));
    },

    "POST /api/suivi": async (req) => vueCitoyen(aMoi(await corps(req))),

    "POST /api/pieces": async (req) => {
      const b = await corps(req);
      const d = aMoi(b);
      if (!["recue", "en_cours", "a_completer"].includes(d.statut)) throw new Erreur(409, "Ce dossier n'accepte plus de pièces");
      const contenu = Buffer.from(String(b.contenu || ""), "base64");
      if (contenu.length > MAX_PIECE) throw new Erreur(413, "Fichier trop volumineux (5 Mo maximum)");
      const type = Object.keys(SIGNATURES).find((t) => contenu.toString("hex", 0, 4).startsWith(SIGNATURES[t]));
      if (!type) throw new Erreur(400, "Format accepté : PDF, JPEG ou PNG");
      if (db.prepare("SELECT COUNT(*) AS n FROM pieces WHERE ref = ?").get(d.ref).n >= 6) throw new Erreur(409, "Maximum 6 fichiers");
      db.prepare("INSERT INTO pieces (ref, nom, type, contenu) VALUES (?, ?, ?, ?)").run(d.ref, texte(b.nom, "nom du fichier"), type, contenu);
      if (d.statut === "a_completer") { changer(d.ref, "en_cours"); historique(d.ref, "en_cours", "Pièces reçues du citoyen"); }
      return vueCitoyen(trouver(d.ref));
    },

    // Paiement SIMULÉ : aucun argent n'est débité. À remplacer par l'API d'un opérateur.
    "POST /api/paiement": async (req) => {
      const b = await corps(req);
      const d = aMoi(b);
      if (d.statut !== "prete" || d.paye_le) throw new Erreur(409, "Le paiement se fait une seule fois, quand le document est prêt");
      if (!OPERATEURS.includes(b.operateur)) throw new Erreur(400, "Opérateur inconnu");
      db.prepare("INSERT INTO paiements (ref, montant, operateur, transaction_id, paye_le) VALUES (?, ?, ?, ?, ?)")
        .run(d.ref, DOCUMENTS[d.document].tarif, b.operateur, `SIM-${hexa(8)}`, Date.now());
      db.prepare("UPDATE demandes SET paye_le = ? WHERE ref = ?").run(Date.now(), d.ref);
      historique(d.ref, "prete", "Paiement reçu (simulation)");
      return vueCitoyen(trouver(d.ref));
    },

    "POST /api/pdf": async (req) => {
      const d = aMoi(await corps(req));
      if (!d.acte) throw new Erreur(409, "Le document n'est pas prêt");
      if (!d.paye_le) throw new Erreur(402, "Paiement requis");
      if (d.statut === "prete") { changer(d.ref, "delivree"); historique(d.ref, "delivree", "Document téléchargé"); }
      const acte = JSON.parse(d.acte);
      return { binaire: pdf.document(acte, { lien: `${urlPublique}/verifier.html?code=${acte.code}` }), type: "application/pdf", nom: `${d.document}-${d.ref}.pdf` };
    },

    "POST /api/verifier": async (req) => {
      const b = await corps(req);
      const d = db.prepare("SELECT * FROM demandes WHERE code = ? AND paye_le IS NOT NULL").get(texte(b.code, "code").toUpperCase());
      if (!d) throw new Erreur(404, "Aucun document ne correspond à ce code");
      const acte = JSON.parse(d.acte);
      return {
        titre: acte.titre, commune: acte.commune, service: acte.service, responsable: acte.responsable, date: acte.delivre_at,
        ref: acte.ref, code: acte.code, paragraphes: acte.texte ? acte.texte.split("\n") : acte.lignes.map(([l, v]) => `${l} : ${v || "—"}`)
      };
    },

    "POST /api/agent/connexion": async (req) => {
      const b = await corps(req);
      const email = texte(b.email, "e-mail").toLowerCase();
      const cle = `${req.socket.remoteAddress}|${email}`;
      const e = echecs.get(cle);
      if (e && e.n >= 5 && Date.now() - e.debut < 900000) throw new Erreur(429, "Trop d'essais, réessayez dans 15 minutes");
      const a = db.prepare("SELECT * FROM agents WHERE email = ?").get(email);
      if (!verifier(String(b.motDePasse || "").trim(), a ? a.mot_de_passe : FAUX) || !a || !a.actif) {
        const n = (e && Date.now() - e.debut < 900000 ? e.n : 0) + 1;
        echecs.set(cle, e && Date.now() - e.debut < 900000 ? { n, debut: e.debut } : { n: 1, debut: Date.now() });
        console.warn(`[sécurité] connexion agent refusée : ${email} depuis ${req.socket.remoteAddress} (essai ${n})`);
        throw new Erreur(401, "E-mail ou mot de passe incorrect");
      }
      echecs.delete(cle);
      const jeton = crypto.randomBytes(32).toString("base64url");
      db.prepare("INSERT INTO sessions (jeton, agent_id, expire_le) VALUES (?, ?, ?)").run(sha(jeton), a.id, Date.now() + 8 * 3600000);
      return { agent: { nom: a.nom, service: a.service, principal: !!a.principal }, cookie: `session=${jeton}; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800` };
    },

    "POST /api/agent/deconnexion": (req) => {
      const a = agentConnecte(req);
      db.prepare("DELETE FROM sessions WHERE agent_id = ?").run(a.id);
      return { ok: true, cookie: "session=; Path=/; Max-Age=0" };
    },

    "GET /api/agent/identite": (req) => { const a = agentConnecte(req); return { agent: { nom: a.nom, service: a.service, principal: !!a.principal } }; },

    // Chaque agent peut changer son propre mot de passe (pas seulement le compte principal).
    "POST /api/agent/motdepasse": async (req) => {
      const a = agentConnecte(req);
      const b = await corps(req);
      const ancien = String(b.ancienMotDePasse || "").trim();
      const nouveau = String(b.nouveauMotDePasse || "").trim();
      if (!verifierMotDePasse(ancien, a.mot_de_passe)) throw new Erreur(401, "Ancien mot de passe incorrect");
      if (nouveau.length < 8) throw new Erreur(400, "Nouveau mot de passe : 8 caractères au minimum");
      db.prepare("UPDATE agents SET mot_de_passe = ? WHERE id = ?").run(hacherMotDePasse(nouveau), a.id);
      return { ok: true };
    },

    // Gestion des comptes administrateurs : réservée au compte principal (admin1).
    "GET /api/admin/agents": (req) => {
      requirePrincipal(req);
      return { agents: db.prepare("SELECT id, email, nom, service, principal, actif FROM agents ORDER BY principal DESC, email").all() };
    },
    "POST /api/admin/agents": async (req) => {
      requirePrincipal(req);
      const b = await corps(req);
      const email = texte(b.email, "e-mail").toLowerCase();
      if (!emailValide(email)) throw new Erreur(400, "E-mail invalide");
      const nom = texte(b.nom, "nom");
      const service = ["etat-civil", "population", "admin"].includes(b.service) ? b.service : echec(400, "Service inconnu");
      if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(email)) throw new Erreur(409, "Un compte existe déjà avec cet e-mail");
      const motDePasse = crypto.randomBytes(9).toString("base64url");
      db.prepare("INSERT INTO agents (email, nom, service, mot_de_passe) VALUES (?, ?, ?, ?)").run(email, nom, service, hacherMotDePasse(motDePasse));
      return { email, motDePasse }; // affiché une seule fois à l'écran, jamais réenregistré en clair
    },
    "POST /api/admin/agents/motdepasse": async (req) => {
      requirePrincipal(req);
      const b = await corps(req);
      const cible = db.prepare("SELECT * FROM agents WHERE id = ?").get(Number(b.id)) || echec(404, "Compte introuvable");
      const motDePasse = crypto.randomBytes(9).toString("base64url");
      db.prepare("UPDATE agents SET mot_de_passe = ? WHERE id = ?").run(hacherMotDePasse(motDePasse), cible.id);
      db.prepare("DELETE FROM sessions WHERE agent_id = ?").run(cible.id);
      return { email: cible.email, motDePasse };
    },
    "POST /api/admin/agents/actif": async (req) => {
      const principal = requirePrincipal(req);
      const b = await corps(req);
      const cible = db.prepare("SELECT * FROM agents WHERE id = ?").get(Number(b.id)) || echec(404, "Compte introuvable");
      if (cible.id === principal.id) throw new Erreur(400, "Vous ne pouvez pas désactiver le compte principal");
      db.prepare("UPDATE agents SET actif = ? WHERE id = ?").run(b.actif ? 1 : 0, cible.id);
      if (!b.actif) db.prepare("DELETE FROM sessions WHERE agent_id = ?").run(cible.id);
      return { ok: true };
    },

    "GET /api/agent/demandes": (req) => {
      const a = agentConnecte(req);
      return {
        agent: { nom: a.nom, service: a.service, principal: !!a.principal },
        demandes: db.prepare("SELECT ref, document, nom, statut, date_limite, paye_le, creee_le FROM demandes WHERE ? IN (service, 'admin') ORDER BY creee_le DESC").all(a.service)
      };
    },

    "GET /api/agent/demande": (req, url) => vueAgent(duService(agentConnecte(req), url.searchParams.get("ref"))),

    "GET /api/agent/pdf": (req, url) => {
      const a = agentConnecte(req);
      const d = duService(a, url.searchParams.get("ref"));
      if (!d.acte) throw new Erreur(409, "Le document n'est pas encore prêt");
      if (d.statut === "prete") { changer(d.ref, "delivree"); historique(d.ref, "delivree", `Document téléchargé par ${a.nom}, à transférer au citoyen`, a.id); }
      const acte = JSON.parse(d.acte);
      return { binaire: pdf.document(acte, { lien: `${urlPublique}/verifier.html?code=${acte.code}` }), type: "application/pdf", nom: `${d.document}-${d.ref}.pdf` };
    },

    "GET /api/agent/piece": (req, url) => {
      const a = agentConnecte(req);
      const p = db.prepare("SELECT * FROM pieces WHERE id = ?").get(Number(url.searchParams.get("id")));
      if (!p) throw new Erreur(404, "Pièce introuvable");
      duService(a, p.ref);
      return { binaire: Buffer.from(p.contenu), type: p.type, nom: p.nom };
    },

    "POST /api/agent/statut": async (req) => {
      const a = agentConnecte(req);
      const b = await corps(req);
      const d = duService(a, b.ref);
      if (!TRANSITIONS[d.statut].includes(b.statut)) throw new Erreur(409, "Action impossible dans l'état actuel");
      const doc = DOCUMENTS[d.document];
      let message = texte(b.message, "message", false, 500);
      const manquantes = doc.pieces.filter((p) => Array.isArray(b.manquantes) && b.manquantes.includes(p));
      if (b.statut === "a_completer" && manquantes.length) message = `Pièces manquantes : ${manquantes.join(" ; ")}. ${message}`.trim();
      if (["a_completer", "rejetee"].includes(b.statut) && !message) throw new Erreur(400, "Indiquez les pièces manquantes ou le motif");
      if (b.statut === "prete") {
        const infos = lireChamps(doc, b.informations, true);
        const code = hexa(6);
        const acte = {
          titre: doc.titre, commune, ref: d.ref, code, delivre_at: Date.now(), signataire: a.nom,
          service: SERVICES[d.service].titre, responsable: SERVICES[d.service].responsable,
          lignes: doc.champs.map((c) => [c.label, c.type === "date" && infos[c.id] ? infos[c.id].split("-").reverse().join("/") : infos[c.id]])
        };
        if (d.document === "naissance") acte.texte = attestationNaissance(infos, { commune, bourgmestre });
        if (d.document === "bonne-vie") {
          acte.titre = "Certificat de bonne conduite, vie et mœurs et de civisme";
          acte.responsable = "Le Bourgmestre";
          acte.texte = certificatBonneVie(infos, { commune, bourgmestre });
        }
        db.prepare("UPDATE demandes SET informations = ?, acte = ?, code = ? WHERE ref = ?").run(JSON.stringify(infos), JSON.stringify(acte), code, d.ref);
      }
      changer(d.ref, b.statut);
      historique(d.ref, b.statut, message, a.id);
      return vueAgent(trouver(d.ref));
    }
  };

  return http.createServer(async (req, res) => {
    const entetes = {
      "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer", "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
      ...(urlPublique.startsWith("https://") ? { "Strict-Transport-Security": "max-age=31536000" } : {})
    };
    const json = (code, data, plus) => { res.writeHead(code, { ...entetes, ...plus, "Content-Type": "application/json; charset=utf-8" }); res.end(JSON.stringify(data)); };
    try {
      const url = new URL(req.url, "http://localhost");
      if (req.method === "GET" && url.pathname === "/modeles.js") {
        res.writeHead(200, { ...entetes, "Content-Type": "text/javascript; charset=utf-8" });
        return res.end(fs.readFileSync(path.join(__dirname, "modeles.js")));
      }
      const page = req.method === "GET" && Object.hasOwn(PAGES, url.pathname) && PAGES[url.pathname];
      if (page && fs.existsSync(path.join(SITE, page[0]))) {
        res.writeHead(200, { ...entetes, "Content-Type": page[1].startsWith("text/") ? `${page[1]}; charset=utf-8` : page[1] });
        return res.end(fs.readFileSync(path.join(SITE, page[0])));
      }
      const route = routes[`${req.method} ${url.pathname}`];
      if (!route) throw new Erreur(404, "Page introuvable");
      const r = await route(req, url);
      if (r.binaire) {
        res.writeHead(200, { ...entetes, "Content-Type": r.type, "Content-Disposition": `attachment; filename="${r.nom.replace(/[^\w.-]/g, "_")}"` });
        return res.end(r.binaire);
      }
      const { cookie, ...data } = r;
      json(200, data, cookie ? { "Set-Cookie": cookie } : {});
    } catch (e) {
      if (!(e instanceof Erreur)) console.error(e);
      json(e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : "Erreur interne" });
    }
  });
}

module.exports = { creerServeur };
