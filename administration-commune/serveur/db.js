"use strict";
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

function ouvrir(fichier) {
  if (fichier !== ":memory:") fs.mkdirSync(path.dirname(fichier), { recursive: true });
  const db = new DatabaseSync(fichier);
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(fs.readFileSync(path.join(__dirname, "..", "base-de-donnees", "schema.sql"), "utf8"));
  return db;
}

function hacher(mdp, sel = crypto.randomBytes(16)) {
  return `${sel.toString("hex")}:${crypto.scryptSync(mdp, sel, 64).toString("hex")}`;
}
function verifier(mdp, empreinte) {
  const [sel] = empreinte.split(":");
  return crypto.timingSafeEqual(Buffer.from(hacher(mdp, Buffer.from(sel, "hex"))), Buffer.from(empreinte));
}

function creerAgent(db, { email, nom, service, motDePasse, principal = false } = {}) {
  if (!motDePasse || motDePasse.length < 10) throw new Error("Mot de passe : 10 caractères au minimum");
  db.prepare("INSERT INTO agents (email, nom, service, mot_de_passe, principal) VALUES (?, ?, ?, ?, ?)").run(email, nom, service, hacher(motDePasse), principal ? 1 : 0);
}

module.exports = { ouvrir, hacher, verifier, creerAgent };
