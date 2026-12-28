// Crée les comptes administrateurs de l'équipe : npm run equipe
// Les mots de passe sont tirés au hasard et affichés une seule fois.
// admin1 est le compte principal : lui seul gère les 9 autres comptes.
"use strict";
const path = require("node:path");
const crypto = require("node:crypto");
const { ouvrir, creerAgent } = require("./db");

const db = ouvrir(process.env.BASE || path.join(__dirname, "..", "donnees", "commune.sqlite"));
for (let n = 1; n <= 10; n++) {
  const email = `admin${n}@equipe.local`;
  if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(email)) { console.log(`${email} existe déjà`); continue; }
  const motDePasse = crypto.randomBytes(9).toString("base64url");
  creerAgent(db, { email, nom: `Administrateur ${n}`, service: "admin", motDePasse, principal: n === 1 });
  console.log(`${email}   ${motDePasse}`);
}
