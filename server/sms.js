// SMS au citoyen : rédaction des messages, file d'attente (table `notifications`) et envoi.
// Le fournisseur est choisi par SMS_PROVIDER (voir server/sms-providers.js).
// Un message mis en file est envoyé aussitôt ; en cas d'échec, il est réessayé plus tard
// (1 min, 5 min, 30 min, 2 h), puis abandonné après 5 tentatives.
"use strict";
const { STATUTS, SERVICES, docParId, docTitre, serviceDe } = require("./catalogue");
const { SmsError } = require("./sms-providers");

const BACKOFF_MS = [60e3, 5 * 60e3, 30 * 60e3, 2 * 3600e3];
const MAX_TENTATIVES = BACKOFF_MS.length + 1;

// ---------- Rédaction ----------
// Alphabet GSM 03.38 (base + extension). Un SMS qui n'utilise que ces caractères tient en
// 160 caractères ; un seul caractère hors alphabet (ê, «, ’…) le fait passer à 70 par SMS.
const GSM = new Set("@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑÜ§¿abcdefghijklmnopqrstuvwxyzäöñüà^{}\\[~]|€");
const REMPLACE = { "’": "'", "‘": "'", "«": '"', "»": '"', "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", "°": "o", "œ": "oe", "Œ": "OE", "\u00a0": " ", "\u202f": " " };

function versGsm(texte) {
  let out = "";
  for (const ch of texte) {
    if (GSM.has(ch)) out += ch;
    else if (REMPLACE[ch]) out += REMPLACE[ch];
    else out += ch.normalize("NFD").replace(/[^\x20-\x7e]/g, "") || "?";
  }
  return out;
}

function messageConfirmation(demande) {
  return versGsm(`Demande reçue : ${docTitre(demande.doc)}, commune de ${demande.commune}. No de suivi ${demande.ref}. Gardez ce numéro pour suivre votre demande.`);
}

function messagePour(demande, statut, note) {
  const base = `${docTitre(demande.doc)} (${demande.ref}), commune de ${demande.commune} : ${STATUTS[statut].label}.`;
  let m = base;
  const doc = docParId(demande.doc);
  if (statut === "prete" && doc && doc.enLigne) m = `${docTitre(demande.doc)} (${demande.ref}) : document prêt. Payez ${doc.frais} FC en ligne, puis téléchargez le PDF.`;
  else if (statut === "prete") m = `${base} Présentez-vous au ${SERVICES[serviceDe(demande.doc)].titre.replace("Service", "service")} avec votre pièce d'identité.`;
  else if ((statut === "complement" || statut === "rejetee") && note) m = `${base} ${note}`;
  return versGsm(m);
}

// ---------- Numéros ----------
// Met un numéro au format international (+243…). Les numéros congolais peuvent être saisis
// avec ou sans indicatif, avec ou sans 0. Renvoie null si le numéro est inutilisable.
function versE164(tel) {
  const brut = String(tel || "").trim();
  let d = brut.replace(/\D/g, "");
  if (brut.startsWith("+") || brut.startsWith("00")) {
    if (brut.startsWith("00")) d = d.slice(2);
    return d.length >= 8 && d.length <= 15 ? `+${d}` : null;
  }
  if (d.startsWith("243") && d.length === 12) return `+${d}`;
  if (d.startsWith("0") && d.length === 10) return `+243${d.slice(1)}`;
  if (d.length === 9) return `+243${d}`;
  return null;
}

// ---------- File d'attente ----------
const ecouteurs = new Set();
const surNouveauMessage = (fn) => { ecouteurs.add(fn); return () => ecouteurs.delete(fn); };

function enfilerMessage(db, demande, message) {
  db.prepare("INSERT INTO notifications (ref, tel, message, created_at, prochain_essai) VALUES (?, ?, ?, ?, 0)")
    .run(demande.ref, demande.tel, message, Date.now());
  // Réveille l'envoi après la fin de la transaction en cours.
  for (const fn of ecouteurs) setImmediate(fn);
}

const enfiler = (db, demande, statut, note) => enfilerMessage(db, demande, messagePour(demande, statut, note));
const enfilerPaiement = (db, demande, montant) => enfilerMessage(db, demande,
  versGsm(`Paiement de ${montant} FC reçu pour ${docTitre(demande.doc)} (${demande.ref}). Votre PDF est disponible dans « Mes demandes ».`));
const enfilerConfirmation = (db, demande) => enfilerMessage(db, demande, messageConfirmation(demande));

// ---------- Envoi ----------
function creerEnvoyeur(db, fournisseur, { intervalMs = 10_000, lot = 20, log = console.log } = {}) {
  const q = {
    aEnvoyer: db.prepare("SELECT * FROM notifications WHERE envoye = 0 AND prochain_essai <= ? ORDER BY id LIMIT ?"),
    succes: db.prepare(`UPDATE notifications SET envoye = 1, envoye_at = ?, tentatives = tentatives + 1,
                        fournisseur = ?, fournisseur_id = ?, derniere_erreur = NULL WHERE id = ?`),
    echec: db.prepare(`UPDATE notifications SET envoye = ?, tentatives = ?, prochain_essai = ?,
                       fournisseur = ?, derniere_erreur = ? WHERE id = ?`)
  };
  let enCours = null;
  let relancer = false;
  let timer = null;
  let desabonner = null;

  async function traiterLot() {
    const now = Date.now();
    const msgs = q.aEnvoyer.all(now, lot);
    for (const n of msgs) {
      const to = versE164(n.tel);
      if (!to) {
        q.echec.run(2, n.tentatives + 1, 0, fournisseur.name, `Numéro invalide : ${n.tel}`, n.id);
        log(`[sms] abandonné #${n.id} (${n.ref}) : numéro invalide`);
        continue;
      }
      try {
        const r = await fournisseur.send(to, n.message);
        q.succes.run(Date.now(), fournisseur.name, r && r.id ? String(r.id) : null, n.id);
      } catch (e) {
        const tentatives = n.tentatives + 1;
        const definitif = (e instanceof SmsError && e.permanent) || tentatives >= MAX_TENTATIVES;
        const prochain = definitif ? 0 : Date.now() + BACKOFF_MS[tentatives - 1];
        q.echec.run(definitif ? 2 : 0, tentatives, prochain, fournisseur.name, String(e.message).slice(0, 500), n.id);
        log(`[sms] échec #${n.id} (${n.ref}), tentative ${tentatives} : ${e.message}${definitif ? " — abandonné" : ""}`);
      }
    }
    return msgs.length;
  }

  // Un seul passage à la fois ; un appel pendant un passage en déclenche un autre ensuite.
  function passage() {
    if (enCours) { relancer = true; return enCours; }
    enCours = (async () => {
      let total = 0;
      try {
        do { relancer = false; total += await traiterLot(); } while (relancer);
      } finally { enCours = null; }
      return total;
    })();
    return enCours;
  }

  return {
    fournisseur: fournisseur.name,
    passage,
    demarrer() {
      desabonner = surNouveauMessage(() => passage().catch((e) => log(`[sms] erreur : ${e.message}`)));
      timer = setInterval(() => passage().catch((e) => log(`[sms] erreur : ${e.message}`)), intervalMs);
      timer.unref();
      passage().catch(() => {});
    },
    async arreter() {
      clearInterval(timer);
      if (desabonner) desabonner();
      if (enCours) await enCours;
    }
  };
}

// ---------- Suivi pour l'administration ----------
function etat(db) {
  const c = { attente: 0, envoyes: 0, abandonnes: 0 };
  for (const r of db.prepare("SELECT envoye, COUNT(*) AS n FROM notifications GROUP BY envoye").all()) {
    if (r.envoye === 0) c.attente = r.n; else if (r.envoye === 1) c.envoyes = r.n; else c.abandonnes = r.n;
  }
  const problemes = db.prepare(`SELECT id, ref, tel, message, envoye, tentatives, prochain_essai, derniere_erreur, created_at
                                FROM notifications WHERE envoye = 2 OR (envoye = 0 AND tentatives > 0)
                                ORDER BY id DESC LIMIT 50`).all();
  return { ...c, problemes };
}

function renvoyer(db, id) {
  const r = db.prepare("UPDATE notifications SET envoye = 0, tentatives = 0, prochain_essai = 0, derniere_erreur = NULL WHERE id = ? AND envoye != 1").run(id);
  if (r.changes) for (const fn of ecouteurs) setImmediate(fn);
  return r.changes > 0;
}

const pourDemande = (db, ref) => db.prepare(
  "SELECT id, message, envoye, tentatives, derniere_erreur, created_at, envoye_at FROM notifications WHERE ref = ? ORDER BY id"
).all(ref);

module.exports = {
  enfiler, enfilerConfirmation, enfilerPaiement, messagePour, messageConfirmation, versGsm, versE164,
  creerEnvoyeur, etat, renvoyer, pourDemande, MAX_TENTATIVES
};
