// Réutilise app/data.js (le même catalogue que l'application) côté serveur.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "app", "data.js"), "utf8"), ctx);
const { COMMUNES, DOCUMENTS } = ctx.window;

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

const docTitre = (id) => (DOCUMENTS.find((d) => d.id === id) || {}).titre || id;

module.exports = { COMMUNES, DOCUMENTS, STATUTS, TRANSITIONS, docTitre };
