// MDP="…" npm run agent -- email@commune "Nom de l'agent" etat-civil|population|admin
"use strict";
const path = require("node:path");
const { ouvrir, creerAgent } = require("./db");

const [email, nom, service] = process.argv.slice(2);
try {
  if (!email || !nom || !service) throw new Error('Usage : MDP="…" npm run agent -- email "Nom" etat-civil|population|admin');
  const db = ouvrir(process.env.BASE || path.join(__dirname, "..", "donnees", "commune.sqlite"));
  creerAgent(db, { email: email.toLowerCase(), nom, service, motDePasse: process.env.MDP });
  console.log(`Compte créé : ${email} (${service})`);
} catch (e) { console.error(e.message); process.exit(1); }
