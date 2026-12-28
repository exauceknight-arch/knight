"use strict";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { ouvrir, creerAgent } = require("../serveur/db");
const { creerServeur } = require("../serveur/app");
const { dateEnToutesLettres } = require("../serveur/modeles");

let serveur, base;
before(async () => {
  const db = ouvrir(":memory:");
  creerAgent(db, { email: "ec@test", nom: "Agent EC", service: "etat-civil", motDePasse: "motdepasse-test" });
  creerAgent(db, { email: "pop@test", nom: "Agent Pop", service: "population", motDePasse: "motdepasse-test" });
  creerAgent(db, { email: "admin@test", nom: "Admin", service: "admin", motDePasse: "motdepasse-test" });
  serveur = creerServeur(db);
  await new Promise((r) => serveur.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${serveur.address().port}`;
});
after(() => serveur.close());

async function api(chemin, data, cookie) {
  const r = await fetch(base + chemin, { method: data ? "POST" : "GET", headers: { "Content-Type": "application/json", cookie: cookie || "" }, body: data && JSON.stringify(data) });
  const pdf = r.headers.get("content-type").startsWith("application/pdf");
  return { code: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0], data: pdf ? Buffer.from(await r.arrayBuffer()) : await r.json() };
}
const connexion = async (email) => (await api("/api/agent/connexion", { email, motDePasse: "motdepasse-test" })).cookie;
const informations = { personne: "Personne Exemple", sexe: "Féminin", date_naissance: "2001-02-03", lieu_naissance: "Ville", mere: "Mère Exemple", nationalite: "congolaise", avenue: "Exemple", quartier: "Exemple", commune_residence: "Exemple" };

test("parcours complet : demande, pièces manquantes, prêt, paiement, PDF, vérification", async () => {
  const d = (await api("/api/demandes", { document: "naissance", nom: "Demandeur", telephone: "0810000000", informations })).data;
  const acces = { ref: d.ref, telephone: "0810000000" };
  const agent = await connexion("ec@test");
  const statut = (s, plus) => api("/api/agent/statut", { ref: d.ref, statut: s, ...plus }, agent);

  assert.equal((await statut("a_completer")).code, 400);
  assert.equal((await statut("a_completer", { manquantes: ["Pièces d'identité des parents"] })).code, 200);
  const apres = await api("/api/pieces", { ...acces, nom: "id.pdf", contenu: Buffer.from("%PDF-1.4 test").toString("base64") });
  assert.equal(apres.data.statut, "en_cours");
  assert.equal((await api("/api/paiement", { ...acces, operateur: "M-Pesa" })).code, 409, "pas de paiement avant « prête »");
  assert.equal((await statut("prete", { informations })).code, 400, "référence au registre obligatoire");
  const pret = await statut("prete", { informations: { ...informations, registre: "Vol. 1, folio 2" } });
  assert.equal(pret.code, 200);
  assert.equal((await api("/api/pdf", acces)).code, 402);
  assert.equal((await api("/api/paiement", { ...acces, operateur: "M-Pesa" })).code, 200);
  const doc = await api("/api/pdf", acces);
  assert.equal(doc.data.subarray(0, 5).toString(), "%PDF-");
  assert.equal((await api("/api/verifier", { code: pret.data.code })).data.paragraphes[0].includes("Personne Exemple"), true);
  assert.equal((await api("/api/suivi", acces)).data.statut, "delivree");
});

test("séparation des services et protections", async () => {
  const d = (await api("/api/demandes", { document: "naissance", nom: "X", telephone: "0820000000", informations })).data;
  const pop = await connexion("pop@test");
  assert.equal((await api(`/api/agent/demande?ref=${d.ref}`, null, pop)).code, 404);
  assert.equal((await api("/api/agent/demandes", null, pop)).data.demandes.length, 0);
  assert.equal((await api("/api/agent/demandes")).code, 401);
  assert.equal((await api("/api/suivi", { ref: d.ref, telephone: "0899999999" })).code, 404);
  const faux = await api("/api/pieces", { ref: d.ref, telephone: "0820000000", nom: "x.exe", contenu: Buffer.from("MZ").toString("base64") });
  assert.equal(faux.code, 400);
});

test("dates écrites en toutes lettres", () => {
  assert.equal(dateEnToutesLettres("2006-12-04"), "le quatrième jour du mois de décembre l'an deux mille six");
  assert.equal(dateEnToutesLettres("1999-05-01"), "le premier jour du mois de mai l'an mille neuf cent quatre-vingt-dix-neuf");
  assert.equal(dateEnToutesLettres("1980-01-21"), "le vingt et unième jour du mois de janvier l'an mille neuf cent quatre-vingts");
  assert.equal(dateEnToutesLettres("1971-03-25"), "le vingt-cinquième jour du mois de mars l'an mille neuf cent soixante et onze");
  assert.equal(dateEnToutesLettres("2000-02-29"), "le vingt-neuvième jour du mois de février l'an deux mille");
});

test("certificat de bonne vie : les mentions judiciaires viennent de l'agent", async () => {
  const infos = { ...informations };
  const d = (await api("/api/demandes", { document: "bonne-vie", nom: "Y", telephone: "0830000000", informations: { ...infos, cond_5ans: "néant" } })).data;
  const agent = await connexion("pop@test");
  const statut = (s, informations) => api("/api/agent/statut", { ref: d.ref, statut: s, informations }, agent);
  const fiche = (await api(`/api/agent/demande?ref=${d.ref}`, null, agent)).data;
  assert.equal(fiche.informations.cond_5ans, undefined, "le citoyen ne peut pas remplir une mention judiciaire");
  await statut("en_cours");
  assert.equal((await statut("prete", infos)).code, 400);
  const mentions = { cond_5ans: "néant", cond_3ans: "néant", cond_15j_5ans: "néant", cond_15j_1an: "néant", expulsion: "néant", verification: "V-1" };
  assert.equal((await statut("prete", { ...infos, ...mentions })).code, 200);
});

test("un administrateur voit les deux services", async () => {
  const c = await connexion("admin@test");
  const liste = (await api("/api/agent/demandes", null, c)).data.demandes;
  const documents = new Set(liste.map((d) => d.document));
  assert.ok(documents.has("naissance") && documents.has("bonne-vie"));
});
