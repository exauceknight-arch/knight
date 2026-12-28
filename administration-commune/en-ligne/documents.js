// Les trois documents et les deux services. Tarifs (en francs) et délais (en jours
// ouvrables) sont des EXEMPLES, à faire valider par la commune.
"use strict";

const SERVICES = {
  "etat-civil": { titre: "Service de l'état civil", responsable: "Officier de l'état civil" },
  "population": { titre: "Service de la population", responsable: "Chef de bureau de la population" }
};

const sexe = { id: "sexe", label: "Sexe", requis: true, choix: ["Féminin", "Masculin"] };

// « agent: true » : champ complété par l'agent d'après les registres.
const DOCUMENTS = {
  "naissance": {
    titre: "Attestation de naissance", service: "etat-civil", tarif: 15000, delai: [2, 7],
    pieces: ["Pièce d'identité du demandeur", "Attestation de la maternité ou ancienne copie", "Pièces d'identité des parents"],
    champs: [
      { id: "personne", label: "Nom complet de la personne née", requis: true }, sexe,
      { id: "date_naissance", label: "Date de naissance", type: "date", requis: true },
      { id: "lieu_naissance", label: "Lieu de naissance", requis: true },
      { id: "pere", label: "Nom complet du père" },
      { id: "mere", label: "Nom complet de la mère", requis: true },
      { id: "nationalite", label: "Nationalité", requis: true },
      { id: "avenue", label: "Résidence : avenue", requis: true },
      { id: "numero", label: "Résidence : numéro" },
      { id: "quartier", label: "Résidence : quartier", requis: true },
      { id: "commune_residence", label: "Résidence : commune", requis: true },
      { id: "registre", label: "Référence au registre", requis: true, agent: true }
    ]
  },
  "deces": {
    titre: "Acte de décès", service: "etat-civil", tarif: 15000, delai: [2, 10],
    pieces: ["Certificat médical de décès", "Pièce d'identité de la personne décédée", "Pièce d'identité du déclarant"],
    champs: [
      { id: "personne", label: "Nom complet de la personne décédée", requis: true }, sexe,
      { id: "date_deces", label: "Date du décès", type: "date", requis: true },
      { id: "lieu_deces", label: "Lieu du décès", requis: true },
      { id: "declarant", label: "Nom complet du déclarant", requis: true },
      { id: "lien", label: "Lien avec la personne décédée", requis: true },
      { id: "registre", label: "Référence au registre", requis: true, agent: true }
    ]
  },
  "bonne-vie": {
    titre: "Attestation de bonne vie et mœurs", service: "population", tarif: 10000, delai: [3, 10],
    pieces: ["Pièce d'identité", "Attestation du chef de quartier", "Photo passeport récente"],
    champs: [
      { id: "personne", label: "Nom complet", requis: true }, sexe,
      { id: "date_naissance", label: "Date de naissance", type: "date", requis: true },
      { id: "lieu_naissance", label: "Lieu de naissance", requis: true },
      { id: "pere", label: "Nom complet du père" },
      { id: "mere", label: "Nom complet de la mère", requis: true },
      { id: "nationalite", label: "Nationalité", requis: true },
      { id: "avenue", label: "Résidence : avenue", requis: true },
      { id: "numero", label: "Résidence : numéro" },
      { id: "quartier", label: "Résidence : quartier", requis: true },
      { id: "commune_residence", label: "Résidence : commune", requis: true },
      // Mentions vérifiées par le service : jamais remplies d'office.
      { id: "cond_5ans", label: "Condamnation à plus de 5 ans (20 dernières années), ou « néant »", requis: true, agent: true },
      { id: "cond_3ans", label: "Condamnation à plus de 3 ans (20 dernières années), ou « néant »", requis: true, agent: true },
      { id: "cond_15j_5ans", label: "Plus de 15 jours ou amende de plus d'un franc (5 dernières années), ou « néant »", requis: true, agent: true },
      { id: "cond_15j_1an", label: "Plus de 15 jours ou amende d'un franc au plus (depuis l'année précédente), ou « néant »", requis: true, agent: true },
      { id: "expulsion", label: "Mesure d'expulsion, ou « néant »", requis: true, agent: true },
      { id: "verification", label: "Référence de la vérification du service", requis: true, agent: true }
    ]
  }
};

const STATUTS = {
  recue: "Reçue", en_cours: "En cours", a_completer: "À compléter",
  prete: "Prête", delivree: "Délivrée", rejetee: "Rejetée"
};
// Ce qu'un agent peut faire selon le statut.
const TRANSITIONS = {
  recue: ["en_cours", "a_completer", "rejetee"],
  en_cours: ["prete", "a_completer", "rejetee"],
  a_completer: ["en_cours", "rejetee"],
  prete: [], delivree: [], rejetee: []
};
const OPERATEURS = ["M-Pesa", "Orange Money", "Airtel Money"];

if (typeof module !== "undefined") module.exports = { SERVICES, DOCUMENTS, STATUTS, TRANSITIONS, OPERATEURS };
