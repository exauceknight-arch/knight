// Crée les comptes administrateurs de l'équipe : npm run equipe
// Les mots de passe sont tirés au hasard et affichés une seule fois.
// Le compte principal (marqué ci-dessous) est seul à pouvoir gérer les autres comptes.
"use strict";
const path = require("node:path");
const crypto = require("node:crypto");
const { ouvrir, creerAgent } = require("./db");

const EQUIPE = [
  // Mot de passe fixe pour le compte principal : simple à taper, aucun caractère spécial
  // (évite les soucis d'autocorrection/majuscule automatique sur mobile).
  { email: "principal@commune.local", nom: "Tshiyoyo Ilunga Exauce", principal: true, motDePasse: "Commune2026Admin" },
  { email: "heritier@equipe.local", nom: "Mukwanga Mbulungu Heritier" },
  { email: "john.kalubadi@equipe.local", nom: "Kalubadi Kalubadi John" },
  { email: "jeanpaul.beya@equipe.local", nom: "Beya Longo Jean-Paul" },
  { email: "anthony@equipe.local", nom: "Basukisa Lendo Anthony" },
];

const db = ouvrir(process.env.BASE || path.join(__dirname, "..", "donnees", "commune.sqlite"));
for (const membre of EQUIPE) {
  if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(membre.email)) { console.log(`${membre.email} existe déjà`); continue; }
  const motDePasse = membre.motDePasse || crypto.randomBytes(9).toString("base64url");
  creerAgent(db, { email: membre.email, nom: membre.nom, service: "admin", motDePasse, principal: !!membre.principal });
  console.log(`${membre.email}   ${motDePasse}   ${membre.nom}${membre.principal ? " (compte principal)" : ""}`);
}
// 5 comptes de réserve, pour le reste de l'équipe (10 personnes au total).
for (let n = 1; n <= 5; n++) {
  const email = `admin-reserve${n}@equipe.local`;
  if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(email)) { console.log(`${email} existe déjà`); continue; }
  const motDePasse = crypto.randomBytes(9).toString("base64url");
  creerAgent(db, { email, nom: `Administrateur (réserve ${n})`, service: "admin", motDePasse });
  console.log(`${email}   ${motDePasse}`);
}
