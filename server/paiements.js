// Paiement en ligne. Seul le mode « simulation » existe : brancher un opérateur
// (M-Pesa, Orange Money, Airtel Money, Afrimoney) demande un contrat marchand.
// Un vrai fournisseur devra implémenter la même méthode debiter() et attendre la
// confirmation de l'opérateur avant de répondre « réussi ».
"use strict";
const crypto = require("node:crypto");

const OPERATEURS = { mpesa: "M-Pesa", orange: "Orange Money", airtel: "Airtel Money", afrimoney: "Afrimoney" };

const simulation = {
  name: "simulation",
  simulation: true,
  // Aucun argent n'est débité. Un numéro finissant par 0000 simule un refus.
  async debiter({ numero }) {
    if (numero.endsWith("0000")) return { reussi: false, motif: "Paiement refusé par l'opérateur (simulation)" };
    return { reussi: true, transactionId: `SIM-${crypto.randomBytes(8).toString("hex").toUpperCase()}` };
  }
};

function fromEnv(env) {
  const nom = env.PAIEMENT_PROVIDER || "simulation";
  if (nom !== "simulation") throw new Error(`PAIEMENT_PROVIDER inconnu : ${nom} (seul « simulation » est disponible)`);
  return simulation;
}

module.exports = { OPERATEURS, simulation, fromEnv };
