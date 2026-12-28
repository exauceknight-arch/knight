"use strict";
const path = require("node:path");
const { open } = require("./db");
const { createServer } = require("./app");
const sms = require("./sms");
const smsProviders = require("./sms-providers");
const paiements = require("./paiements");

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, "..", "data", "mdc.sqlite");

const db = open(DB_FILE);

// Passerelle SMS : une configuration incomplète arrête le démarrage plutôt que de perdre des SMS.
let fournisseur, paiement;
try {
  fournisseur = smsProviders.fromEnv(process.env);
  paiement = paiements.fromEnv(process.env);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const envoyeur = sms.creerEnvoyeur(db, fournisseur, { intervalMs: Number(process.env.SMS_INTERVAL_MS) || 10_000 });
envoyeur.demarrer();

const server = createServer(db, { smsFournisseur: fournisseur.name, paiement }).listen(PORT, () => {
  console.log(`Application citoyens : http://localhost:${PORT}/`);
  console.log(`Espace agents        : http://localhost:${PORT}/agent/`);
  console.log(`SMS                  : ${fournisseur.name === "console" ? "console (aucun SMS réel envoyé ; définir SMS_PROVIDER)" : fournisseur.name}`);
  if (paiement.simulation) console.log("Paiement             : simulation (aucun argent débité, PDF marqués SPÉCIMEN)");
  const n = db.prepare("SELECT COUNT(*) AS n FROM agents").get().n;
  if (!n) console.log("Aucun compte agent. Créez un administrateur : npm run create-agent -- --admin --email … --nom …");
});

// Arrêt propre : on termine les envois en cours.
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    server.close();
    await envoyeur.arreter();
    process.exit(0);
  });
}
