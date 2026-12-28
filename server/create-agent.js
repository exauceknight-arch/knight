// Crée un compte depuis la ligne de commande (utile pour le premier administrateur).
//   npm run create-agent -- --admin --email admin@exemple.cd --nom "Admin"
//   npm run create-agent -- --email agent@exemple.cd --nom "Agent Lemba" --commune Lemba
// Le mot de passe est demandé de façon masquée, ou lu dans la variable AGENT_PASSWORD.
"use strict";
const path = require("node:path");
const { parseArgs } = require("node:util");
const { open } = require("./db");
const { hashPassword } = require("./auth");
const { COMMUNES, SERVICES } = require("./catalogue");

const { values: o } = parseArgs({
  options: { email: { type: "string" }, nom: { type: "string" }, commune: { type: "string" }, service: { type: "string" }, admin: { type: "boolean" } }
});

function fail(msg) { console.error(msg); process.exit(1); }
if (!o.email || !o.nom) fail("Usage : --email … --nom … (--commune … | --admin)");
if (!o.admin && !COMMUNES.includes(o.commune)) fail(`Commune inconnue. Choix : ${COMMUNES.join(", ")}`);

if (o.service && !Object.hasOwn(SERVICES, o.service)) fail(`Service inconnu. Choix : ${Object.keys(SERVICES).join(", ")}`);

function askPassword() {
  if (process.env.AGENT_PASSWORD) return Promise.resolve(process.env.AGENT_PASSWORD);
  if (!process.stdin.isTTY) fail("Définissez AGENT_PASSWORD ou lancez la commande dans un terminal.");
  return new Promise((resolve) => {
    process.stdout.write("Mot de passe (10 caractères min.) : ");
    process.stdin.setRawMode(true);
    let pw = "";
    process.stdin.on("data", (buf) => {
      for (const ch of buf.toString("utf8")) {
        if (ch === "\r" || ch === "\n") { process.stdin.setRawMode(false); process.stdout.write("\n"); process.stdin.pause(); return resolve(pw); }
        if (ch === "\u0003") process.exit(130);
        if (ch === "\u007f") pw = pw.slice(0, -1); else pw += ch;
      }
    });
  });
}

(async () => {
  const pw = await askPassword();
  if (pw.length < 10) fail("Le mot de passe doit faire au moins 10 caractères.");
  const db = open(process.env.DB_FILE || path.join(__dirname, "..", "data", "mdc.sqlite"));
  try {
    db.prepare("INSERT INTO agents (email, nom, role, commune, service, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run(o.email.toLowerCase(), o.nom, o.admin ? "admin" : "agent", o.admin ? null : o.commune, o.admin ? null : o.service || null, hashPassword(pw), Date.now());
  } catch (e) {
    fail(/UNIQUE/.test(e.message) ? "Un compte existe déjà avec cet e-mail." : e.message);
  }
  console.log(`Compte ${o.admin ? "administrateur" : "agent (" + o.commune + ")"} créé : ${o.email}`);
})();
