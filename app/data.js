// Données du catalogue — source : « Les documents délivrés par une commune à Kinshasa / en RDC ».
// Les pièces à fournir sont INDICATIVES : la liste, les frais et les délais varient d'une commune à l'autre.

window.COMMUNES = [
  "Bandalungwa", "Barumbu", "Bumbu", "Gombe", "Kalamu", "Kasa-Vubu",
  "Kimbanseke", "Kinshasa", "Kintambo", "Kisenso", "Lemba", "Limete",
  "Lingwala", "Makala", "Maluku", "Masina", "Matete", "Mont-Ngafula",
  "Ndjili", "Ngaba", "Ngaliema", "Ngiri-Ngiri", "Nsele", "Selembao"
];

window.CATEGORIES = {
  "etat-civil": { titre: "État civil", icone: "📜" },
  "attestations": { titre: "Attestations administratives", icone: "🗂️" }
};

window.DOCUMENTS = [
  {
    id: "acte-naissance",
    categorie: "etat-civil",
    titre: "Acte de naissance",
    resume: "Acte, copies ou extraits d'acte de naissance.",
    ou: "Bureau de l'état civil de la commune où la naissance a été déclarée.",
    pieces: [
      "Pièce d'identité du demandeur",
      "Références de l'acte (date, numéro, commune) pour une copie ou un extrait",
      "Pour une déclaration : attestation de naissance de la maternité et pièces d'identité des parents"
    ],
    attention: "Passé le délai légal de déclaration, il faut en principe un jugement supplétif du tribunal."
  },
  {
    id: "attestation-celibat",
    categorie: "etat-civil",
    titre: "Attestation de célibat",
    resume: "Atteste que la personne n'est pas mariée.",
    ou: "Commune de résidence.",
    pieces: ["Pièce d'identité", "Acte de naissance", "Attestation de résidence (selon la commune)"]
  },
  {
    id: "acte-mariage",
    categorie: "etat-civil",
    titre: "Acte de mariage",
    resume: "Acte, copie ou extrait d'acte de mariage.",
    ou: "État civil du lieu où le mariage a été célébré.",
    pieces: ["Pièces d'identité des époux", "Références de l'acte (date, commune)"]
  },
  {
    id: "acte-deces",
    categorie: "etat-civil",
    titre: "Acte de décès",
    resume: "Constate officiellement un décès.",
    ou: "Commune du lieu du décès.",
    pieces: [
      "Certificat médical de décès ou attestation de l'hôpital",
      "Pièce d'identité du défunt (si disponible)",
      "Pièce d'identité du déclarant"
    ]
  },
  {
    id: "filiation",
    categorie: "etat-civil",
    titre: "Actes liés à la filiation",
    resume: "Reconnaissance d'un enfant, adoption.",
    ou: "Bureau de l'état civil de la commune.",
    pieces: ["Acte de naissance de l'enfant", "Pièces d'identité des parents concernés"],
    attention: "L'adoption passe aussi par une décision du tribunal."
  },
  {
    id: "attestation-residence",
    categorie: "attestations",
    titre: "Attestation de résidence",
    resume: "Prouve l'adresse de résidence dans la commune.",
    ou: "Commune de résidence (souvent après passage chez le chef de quartier).",
    pieces: ["Pièce d'identité", "Attestation du chef de quartier ou d'avenue (selon la commune)"]
  },
  {
    id: "composition-menage",
    categorie: "attestations",
    titre: "Composition de ménage",
    resume: "Liste les membres du ménage ou de la famille.",
    ou: "Commune de résidence.",
    pieces: ["Pièce d'identité du chef de ménage", "Actes de naissance ou de mariage des membres"]
  },
  {
    id: "perte-pieces",
    categorie: "attestations",
    titre: "Attestation de perte de pièces d'identité",
    resume: "Constate la perte d'une pièce d'identité.",
    ou: "Commune de résidence.",
    pieces: ["Déclaration de perte", "Copie de la pièce perdue ou ses références (si disponibles)"]
  },
  {
    id: "autres-attestations",
    categorie: "attestations",
    titre: "Autres attestations (selon les communes)",
    resume: "Bonne conduite, vie et mœurs, veuvage, prise en charge, certificat de nationalité d'usage local.",
    ou: "Commune de résidence, si elle délivre ce document.",
    pieces: ["Pièce d'identité", "Justificatifs propres à chaque attestation"],
    attention: "Le certificat officiel de nationalité relève du ministère de la Justice."
  }
];

window.HORS_COMMUNE = [
  { titre: "Passeport", service: "Ministère des Affaires étrangères" },
  { titre: "Carte d'électeur", service: "CENI" },
  { titre: "Casier judiciaire", service: "Parquet" },
  { titre: "Jugement supplétif", service: "Tribunal" }
];
