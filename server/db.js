// Base de données SQLite (module intégré à Node 22+), schéma et accès.
"use strict";
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");

const SCHEMA = `
CREATE TABLE IF NOT EXISTS agents (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('agent', 'admin')),
  commune       TEXT,                      -- NULL pour un admin (toutes les communes)
  password_hash TEXT NOT NULL,
  actif         INTEGER NOT NULL DEFAULT 1,
  created_at    INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  agent_id   INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS demandes (
  ref        TEXT PRIMARY KEY,
  doc        TEXT NOT NULL,
  commune    TEXT NOT NULL,
  nom        TEXT NOT NULL,
  tel        TEXT NOT NULL,
  motif      TEXT NOT NULL DEFAULT '',
  statut     TEXT NOT NULL DEFAULT 'envoyee',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS demandes_commune_statut ON demandes (commune, statut, created_at DESC);

CREATE TABLE IF NOT EXISTS historique (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut     TEXT NOT NULL,
  note       TEXT NOT NULL DEFAULT '',
  agent_id   INTEGER REFERENCES agents(id),
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS historique_ref ON historique (ref, created_at);

-- File d'attente des SMS à envoyer au citoyen (traitée par la passerelle SMS).
CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL,
  tel        TEXT NOT NULL,
  message    TEXT NOT NULL,
  envoye     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
`;

function open(file) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  return db;
}

// Transaction simple (DatabaseSync n'a pas d'aide intégrée).
function tx(db, fn) {
  db.exec("BEGIN");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { db.exec("ROLLBACK"); throw e; }
}

module.exports = { open, tx };
