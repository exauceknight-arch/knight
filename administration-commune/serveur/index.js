"use strict";
const path = require("node:path");
const { ouvrir, creerAgent } = require("./db");
const { creerServeur } = require("./app");

const db = ouvrir(process.env.BASE || path.join(__dirname, "..", "donnees", "commune.sqlite"));
const port = Number(process.env.PORT) || 3000;

// Comptes de démonstration, seulement si demandé : DEMO=1 npm start
if (process.env.DEMO === "1" && !db.prepare("SELECT 1 FROM agents").get()) {
  creerAgent(db, { email: "etatcivil@demo.local", nom: "Agent état civil (démo)", service: "etat-civil", motDePasse: "demo-commune" });
  creerAgent(db, { email: "population@demo.local", nom: "Agent population (démo)", service: "population", motDePasse: "demo-commune" });
}

creerServeur(db, { commune: process.env.COMMUNE, bourgmestre: process.env.BOURGMESTRE, urlPublique: process.env.URL_PUBLIQUE || `http://localhost:${port}` }).listen(port, process.env.HOTE || "127.0.0.1", () => {
  console.log(`Citoyens : http://localhost:${port}/`);
  console.log(`Agents   : http://localhost:${port}/agent`);
});
