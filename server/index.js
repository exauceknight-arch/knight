"use strict";
const path = require("node:path");
const { open } = require("./db");
const { createServer } = require("./app");

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, "..", "data", "mdc.sqlite");

const db = open(DB_FILE);
createServer(db).listen(PORT, () => {
  console.log(`Application citoyens : http://localhost:${PORT}/`);
  console.log(`Espace agents        : http://localhost:${PORT}/agent/`);
  const n = db.prepare("SELECT COUNT(*) AS n FROM agents").get().n;
  if (!n) console.log("Aucun compte agent. Créez un administrateur : npm run create-agent -- --admin --email … --nom …");
});
