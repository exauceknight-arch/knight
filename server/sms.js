// Notifications SMS au citoyen.
// Les messages sont mis en file dans la table `notifications`. Brancher ici la passerelle
// SMS choisie (opérateur local, agrégateur…) : tant qu'aucune n'est configurée,
// les messages restent en file et sont seulement affichés dans la console.
"use strict";
const { STATUTS, docTitre } = require("./catalogue");

function messagePour(demande, statut, note) {
  const base = `${docTitre(demande.doc)} (${demande.ref}), commune de ${demande.commune} : ${STATUTS[statut].label}.`;
  if (statut === "prete") return `${base} Présentez-vous au bureau de l'état civil avec votre pièce d'identité.`;
  if ((statut === "complement" || statut === "rejetee") && note) return `${base} ${note}`;
  return base;
}

function enfiler(db, demande, statut, note) {
  const message = messagePour(demande, statut, note);
  db.prepare("INSERT INTO notifications (ref, tel, message, created_at) VALUES (?, ?, ?, ?)")
    .run(demande.ref, demande.tel, message, Date.now());
  if (process.env.NODE_ENV !== "test") console.log(`[sms en file] → ${demande.tel} : ${message}`);
}

module.exports = { enfiler, messagePour };
