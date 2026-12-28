// Texte des documents rédigés en phrases, à partir des informations saisies.
"use strict";

const UNITES = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const DIZAINES = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];
const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function enLettres(n) {
  if (n >= 1000) return [n >= 2000 ? `${enLettres(Math.floor(n / 1000))} mille` : "mille", n % 1000 ? enLettres(n % 1000) : ""].join(" ").trim();
  if (n >= 100) {
    const c = Math.floor(n / 100), r = n % 100;
    return `${c > 1 ? `${UNITES[c]} ` : ""}cent${c > 1 && !r ? "s" : ""}${r ? ` ${enLettres(r)}` : ""}`;
  }
  if (n < 20) return UNITES[n];
  const d = Math.floor(n / 10);
  const u = d === 7 || d === 9 ? 10 + (n % 10) : n % 10;
  if (!u) return n === 80 ? "quatre-vingts" : DIZAINES[d];
  return `${DIZAINES[d]}${(u === 1 || u === 11) && d < 8 ? " et " : "-"}${UNITES[u]}`;
}

function ordinal(n) {
  if (n === 1) return "premier";
  const mot = enLettres(n).replace(/s$/, (s) => (n === 3 ? s : ""));
  if (mot.endsWith("cinq")) return `${mot}uième`;
  if (mot.endsWith("neuf")) return `${mot.slice(0, -1)}vième`;
  return `${mot.replace(/e$/, "")}ième`;
}

// « 2006-12-04 » → « le quatrième jour du mois de décembre l'an deux mille six »
function dateEnToutesLettres(iso) {
  const [a, m, j] = iso.split("-").map(Number);
  return `le ${ordinal(j)} jour du mois de ${MOIS[m - 1]} l'an ${enLettres(a)}`;
}

const VIDE = "……………………";

// Filiation et résidence, communes aux deux modèles.
function identite(i) {
  return `${i.sexe === "Féminin" ? "fille" : "fils"} de ${i.pere || VIDE} et de ${i.mere}, de nationalité ${i.nationalite}, résidant sur l'avenue ${i.avenue} n° ${i.numero || "……"}, quartier ${i.quartier}, dans la commune de ${i.commune_residence}, ville-province de Kinshasa`;
}

function attestationNaissance(i, { commune, bourgmestre }) {
  const f = i.sexe === "Féminin";
  return `Je soussigné(e), ${bourgmestre || VIDE}, Bourgmestre de la ${commune}, atteste par la présente qu'il ressort des documents en ma possession que ${f ? "la nommée" : "le nommé"} ${i.personne}, ${identite(i)}, est effectivement ${f ? "née" : "né"} à ${i.lieu_naissance}, ${dateEnToutesLettres(i.date_naissance)}.`;
}

function certificatBonneVie(i, { commune, bourgmestre }) {
  const date = i.date_naissance.split("-").reverse().join("/");
  return [
    `Je soussigné(e), ${bourgmestre || VIDE}, Bourgmestre et officier de la ${commune}, certifie que ${i.personne}, ${i.sexe === "Féminin" ? "née" : "né"} à ${i.lieu_naissance}, le ${date}, ${identite(i)}, est de bonne conduite, vie et mœurs et que son attitude civique n'a donné lieu à aucun reproche.`,
    `Condamnation à plus de 5 ans de servitude pénale encourue en RDC pendant les 20 années précédentes : ${i.cond_5ans}`,
    `Condamnation à plus de 3 ans de servitude pénale encourue en RDC pendant les 20 années précédentes : ${i.cond_3ans}`,
    `Condamnation à plus de 15 jours de servitude pénale ou une amende supérieure à un franc congolais encourue pendant les 5 années précédentes : ${i.cond_15j_5ans}`,
    `Condamnation à plus de 15 jours de servitude pénale ou une amende ne dépassant pas un franc congolais encourue en RDC depuis l'année précédente : ${i.cond_15j_1an}`,
    `Mention éventuelle d'une mesure d'expulsion : ${i.expulsion}`
  ].join("\n");
}

// Le même fichier sert au serveur (PDF) et à la page (aperçu).
if (typeof module !== "undefined") module.exports = { attestationNaissance, certificatBonneVie, dateEnToutesLettres };
