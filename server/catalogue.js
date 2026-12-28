// Réutilise app/data.js (le même catalogue que l'application) côté serveur.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "app", "data.js"), "utf8"), ctx);
const { COMMUNES, DOCUMENTS, SERVICES } = ctx.window;

const STATUTS = {
  envoyee:    { label: "Envoyée" },
  traitement: { label: "En traitement" },
  complement: { label: "Pièces manquantes" },
  prete:      { label: "Prête à retirer" },
  retiree:    { label: "Retirée" },
  rejetee:    { label: "Rejetée" }
};

// Transitions autorisées pour un agent.
const TRANSITIONS = {
  envoyee:    ["traitement", "complement", "rejetee"],
  traitement: ["complement", "prete", "rejetee"],
  complement: ["traitement", "rejetee"],
  prete:      ["retiree"],
  retiree:    [],
  rejetee:    []
};

const docParId = (id) => DOCUMENTS.find((d) => d.id === id);
const docTitre = (id) => (docParId(id) || {}).titre || id;
const enLigne = (id) => !!(docParId(id) || {}).enLigne;
const serviceDe = (id) => {
  const d = docParId(id) || {};
  return d.service || (d.categorie === "etat-civil" ? "etat-civil" : "population");
};

// Actions possibles pour un agent sur une demande. Pour un document en ligne, c'est le
// téléchargement du citoyen qui clôt le dossier ; l'agent peut rouvrir un dossier non payé.
function transitionsPour(demande) {
  if (enLigne(demande.doc) && demande.statut === "prete") return demande.paye_at ? [] : ["traitement"];
  return TRANSITIONS[demande.statut] || [];
}

// Échéance : n jours ouvrables (hors samedi et dimanche) après le dépôt.
function ajouterJoursOuvrables(ms, n) {
  const d = new Date(ms);
  while (n > 0) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) n--;
  }
  return d.getTime();
}

module.exports = {
  COMMUNES, DOCUMENTS, SERVICES, STATUTS, TRANSITIONS,
  docParId, docTitre, enLigne, serviceDe, transitionsPour, ajouterJoursOuvrables
};
