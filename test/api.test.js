"use strict";
process.env.NODE_ENV = "test";
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { open } = require("../server/db");
const { createServer } = require("../server/app");
const { hashPassword } = require("../server/auth");

let server, base, db;
const PW = "motdepasse-solide";

before(async () => {
  db = open(":memory:");
  const add = db.prepare("INSERT INTO agents (email, nom, role, commune, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?)");
  add.run("lemba@test.cd", "Agent Lemba", "agent", "Lemba", hashPassword(PW), Date.now());
  add.run("gombe@test.cd", "Agent Gombe", "agent", "Gombe", hashPassword(PW), Date.now());
  add.run("admin@test.cd", "Admin", "admin", null, hashPassword(PW), Date.now());
  server = createServer(db);
  await new Promise((r) => server.listen(0, r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function api(method, path, body, cookie) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json, setCookie: res.headers.get("set-cookie") };
}
async function login(email) {
  const r = await api("POST", "/api/agent/login", { email, password: PW });
  assert.equal(r.status, 200);
  return r.setCookie.split(";")[0];
}
const demande = (extra = {}) => ({ doc: "acte-naissance", commune: "Lemba", nom: "Mbuyi Kalala", tel: "+243 812 345 678", ...extra });

test("un citoyen dépose une demande et la suit avec son téléphone", async () => {
  const r = await api("POST", "/api/demandes", demande());
  assert.equal(r.status, 201);
  assert.match(r.json.ref, /^KIN-\d{6}-[A-Z2-9]{6}$/);

  const ok = await api("GET", `/api/demandes/${r.json.ref}?tel=0812345678`);
  assert.equal(ok.status, 200);
  assert.equal(ok.json.statut, "envoyee");
  assert.equal(ok.json.nom, undefined, "le suivi public ne renvoie pas les données personnelles");

  const ko = await api("GET", `/api/demandes/${r.json.ref}?tel=0999999999`);
  assert.equal(ko.status, 404, "mauvais téléphone : introuvable");
});

test("les demandes invalides sont refusées", async () => {
  assert.equal((await api("POST", "/api/demandes", demande({ commune: "Paris" }))).status, 400);
  assert.equal((await api("POST", "/api/demandes", demande({ doc: "passeport" }))).status, 400);
  assert.equal((await api("POST", "/api/demandes", demande({ tel: "123" }))).status, 400);
  assert.equal((await api("POST", "/api/demandes", demande({ nom: "" }))).status, 400);
});

test("connexion : mauvais mot de passe refusé, routes agents protégées", async () => {
  assert.equal((await api("POST", "/api/agent/login", { email: "lemba@test.cd", password: "faux" })).status, 401);
  assert.equal((await api("POST", "/api/agent/login", { email: "inconnu@test.cd", password: PW })).status, 401);
  assert.equal((await api("GET", "/api/agent/demandes")).status, 401);
  assert.equal((await api("GET", "/api/admin/agents", null, await login("lemba@test.cd"))).status, 403);
});

test("un agent ne voit que les demandes de sa commune", async () => {
  const { json } = await api("POST", "/api/demandes", demande({ commune: "Gombe" }));
  const lemba = await login("lemba@test.cd");
  const list = await api("GET", "/api/agent/demandes", null, lemba);
  assert.ok(list.json.items.length >= 1);
  assert.ok(list.json.items.every((d) => d.commune === "Lemba"));
  assert.equal((await api("GET", `/api/agent/demandes/${json.ref}`, null, lemba)).status, 404);
  assert.equal((await api("POST", `/api/agent/demandes/${json.ref}/statut`, { statut: "traitement" }, lemba)).status, 404);

  const admin = await login("admin@test.cd");
  assert.equal((await api("GET", `/api/agent/demandes/${json.ref}`, null, admin)).status, 200);
});

test("cycle de traitement, transitions contrôlées et SMS en file", async () => {
  const { json: { ref } } = await api("POST", "/api/demandes", demande());
  const c = await login("lemba@test.cd");
  const set = (statut, note) => api("POST", `/api/agent/demandes/${ref}/statut`, { statut, note }, c);

  assert.equal((await set("retiree")).status, 409, "on ne saute pas d'étape");
  assert.equal((await set("complement")).status, 400, "une note est obligatoire");
  assert.equal((await set("complement", "Apportez l'attestation de la maternité.")).status, 200);
  assert.equal((await set("traitement")).status, 200);
  const prete = await set("prete");
  assert.equal(prete.status, 200);
  assert.deepEqual(prete.json.transitions, ["retiree"]);
  assert.equal(prete.json.historique.length, 4);

  const suivi = await api("GET", `/api/demandes/${ref}?tel=243812345678`);
  assert.equal(suivi.json.statut, "prete");
  assert.equal(suivi.json.historique[1].note, "Apportez l'attestation de la maternité.");

  const sms = db.prepare("SELECT message FROM notifications WHERE ref = ? ORDER BY id").all(ref);
  assert.equal(sms.length, 4, "confirmation + 3 changements de statut");
  assert.match(sms[0].message, new RegExp(`No de suivi ${ref}`));
  assert.match(sms[3].message, /Prete à retirer/, "ê remplacé : le SMS reste en alphabet GSM");

  const stats = await api("GET", "/api/agent/stats", null, c);
  assert.equal(stats.json.commune, "Lemba");
  assert.ok(stats.json.parStatut.prete >= 1);
});

test("l'admin crée et désactive un agent", async () => {
  const admin = await login("admin@test.cd");
  const r = await api("POST", "/api/admin/agents", { email: "ngaba@test.cd", nom: "Agent Ngaba", commune: "Ngaba", password: PW }, admin);
  assert.equal(r.status, 201);
  assert.equal((await api("POST", "/api/admin/agents", { email: "ngaba@test.cd", nom: "X", commune: "Ngaba", password: PW }, admin)).status, 409);
  assert.equal((await api("POST", "/api/admin/agents", { email: "x@test.cd", nom: "X", commune: "Ngaba", password: "court" }, admin)).status, 400);

  const ngaba = await login("ngaba@test.cd");
  assert.equal((await api("PATCH", `/api/admin/agents/${r.json.agent.id}`, { actif: false }, admin)).status, 200);
  assert.equal((await api("GET", "/api/agent/me", null, ngaba)).status, 401, "la session est coupée");
  assert.equal((await api("POST", "/api/agent/login", { email: "ngaba@test.cd", password: PW })).status, 401);
});

test("les requêtes sans JSON et les chemins hors dossier sont refusés", async () => {
  const r = await fetch(base + "/api/demandes", { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}" });
  assert.equal(r.status, 415);
  const t = await fetch(base + "/agent/..%2f..%2fpackage.json");
  assert.ok([403, 404].includes(t.status));
  assert.equal((await fetch(base + "/")).status, 200);
});

test("CORS : l'application mobile accède aux routes publiques, pas à l'espace agents", async () => {
  const pre = await fetch(base + "/api/demandes", { method: "OPTIONS", headers: { Origin: "https://localhost", "Access-Control-Request-Method": "POST" } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get("access-control-allow-origin"), "https://localhost");
  const ok = await fetch(base + "/api/catalogue", { headers: { Origin: "https://localhost" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://localhost");
  const agent = await fetch(base + "/api/agent/me", { headers: { Origin: "https://localhost" } });
  assert.equal(agent.headers.get("access-control-allow-origin"), null);
  const autre = await fetch(base + "/api/catalogue", { headers: { Origin: "https://pirate.example" } });
  assert.equal(autre.headers.get("access-control-allow-origin"), null);
});
