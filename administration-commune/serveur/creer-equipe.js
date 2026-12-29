// Crée les comptes administrateurs de l'équipe : npm run equipe
// Les mots de passe sont tirés au hasard et affichés une seule fois.
// Le compte principal (marqué ci-dessous) est seul à pouvoir gérer les autres comptes.
"use strict";
const path = require("node:path");
const crypto = require("node:crypto");
const { ouvrir, creerAgent } = require("./db");

// Mots de passe fixes, simples à taper (lettres + chiffres uniquement, aucun caractère spécial) :
// ça évite les soucis d'autocorrection/majuscule automatique sur mobile rencontrés avec des
// mots de passe aléatoires complexes.
const EQUIPE = [
  { email: "principal@commune.local", nom: "Tshiyoyo Ilunga Exauce", principal: true, motDePasse: "Commune2026Admin" },
  { email: "heritier@equipe.local", nom: "Mukwanga Mbulungu Heritier", motDePasse: "Heritier2026Admin" },
  { email: "john.kalubadi@equipe.local", nom: "Kalubadi Kalubadi John", motDePasse: "JohnK2026Admin" },
  { email: "jeanpaul.beya@equipe.local", nom: "Beya Longo Jean-Paul", motDePasse: "JeanPaul2026Admin" },
  { email: "anthony@equipe.local", nom: "Basukisa Lendo Anthony", motDePasse: "Anthony2026Admin" },
  { email: "ange@equipe.local", nom: "Ange", motDePasse: "Ange2026Admin" },
];

const db = ouvrir(process.env.BASE || path.join(__dirname, "..", "donnees", "commune.sqlite"));
for (const membre of EQUIPE) {
  if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(membre.email)) { console.log(`${membre.email} existe déjà`); continue; }
  const motDePasse = membre.motDePasse || crypto.randomBytes(9).toString("base64url");
  creerAgent(db, { email: membre.email, nom: membre.nom, service: "admin", motDePasse, principal: !!membre.principal });
  console.log(`${membre.email}   ${motDePasse}   ${membre.nom}${membre.principal ? " (compte principal)" : ""}`);
}
// 4 comptes de réserve, pour le reste de l'équipe (10 personnes au total).
for (let n = 2; n <= 5; n++) {
  const email = `admin-reserve${n}@equipe.local`;
  if (db.prepare("SELECT 1 FROM agents WHERE email = ?").get(email)) { console.log(`${email} existe déjà`); continue; }
  const motDePasse = `Reserve${n}2026Admin`;
  creerAgent(db, { email, nom: `Administrateur (réserve ${n})`, service: "admin", motDePasse });
  console.log(`${email}   ${motDePasse}`);
}
