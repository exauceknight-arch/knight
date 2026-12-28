// Base de données SQLite (module intégré à Node 22+), schéma et accès.
"use strict";
const { DatabaseSync } = require("node:sqlite");
const fs = require("node:fs");
const path = require("node:path");
const { DOCUMENTS, serviceDe } = require("./catalogue");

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

-- Justificatifs envoyés par le citoyen.
CREATE TABLE IF NOT EXISTS pieces (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom        TEXT NOT NULL,
  type       TEXT NOT NULL,
  taille     INTEGER NOT NULL,
  contenu    BLOB NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS pieces_ref ON pieces (ref);

-- Paiements en ligne (un seul paiement réussi par demande).
CREATE TABLE IF NOT EXISTS paiements (
  id             INTEGER PRIMARY KEY,
  ref            TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  montant        INTEGER NOT NULL,
  devise         TEXT NOT NULL DEFAULT 'CDF',
  operateur      TEXT NOT NULL,
  numero         TEXT NOT NULL,            -- numéro débité, masqué
  transaction_id TEXT NOT NULL UNIQUE,
  fournisseur    TEXT NOT NULL,
  created_at     INTEGER NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS paiements_ref ON paiements (ref);

-- File d'attente des SMS à envoyer au citoyen (traitée par server/sms.js).
-- envoye : 0 = en attente, 1 = envoyé, 2 = abandonné (numéro invalide ou trop d'échecs).
CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY,
  ref        TEXT NOT NULL,
  tel        TEXT NOT NULL,
  message    TEXT NOT NULL,
  envoye     INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
`;

// Colonnes ajoutées après la première version : ajoutées aux bases existantes au démarrage.
const MIGRATIONS = {
  agents: {
    service: "TEXT"            // NULL = les deux services
  },
  demandes: {
    service:    "TEXT",
    champs:     "TEXT NOT NULL DEFAULT '{}'",
    echeance:   "INTEGER",
    paye_at:    "INTEGER",
    acte:       "TEXT",        // contenu figé du document validé (JSON)
    code_verif: "TEXT"
  },
  notifications: {
    tentatives:      "INTEGER NOT NULL DEFAULT 0",
    prochain_essai:  "INTEGER NOT NULL DEFAULT 0",
    derniere_erreur: "TEXT",
    fournisseur:     "TEXT",
    fournisseur_id:  "TEXT",
    envoye_at:       "INTEGER"
  }
};

function migrate(db) {
  for (const [table, cols] of Object.entries(MIGRATIONS)) {
    const existing = new Set(db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name));
    for (const [col, def] of Object.entries(cols)) {
      if (!existing.has(col)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  }
  db.exec("CREATE INDEX IF NOT EXISTS notifications_file ON notifications (envoye, prochain_essai)");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS demandes_code ON demandes (code_verif)");
  const service = db.prepare("UPDATE demandes SET service = ? WHERE service IS NULL AND doc = ?");
  for (const d of DOCUMENTS) service.run(serviceDe(d.id), d.id);
}

function open(file) {
  if (file !== ":memory:") fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

// Transaction simple (DatabaseSync n'a pas d'aide intégrée).
function tx(db, fn) {
  db.exec("BEGIN");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { db.exec("ROLLBACK"); throw e; }
}

module.exports = { open, tx };
