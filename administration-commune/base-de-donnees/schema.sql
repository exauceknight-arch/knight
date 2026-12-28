-- Base de données « Administration commune » (SQLite).
-- Appliquée automatiquement au démarrage du serveur.

-- Agents communaux : un seul service chacun ; « admin » voit les deux services.
CREATE TABLE IF NOT EXISTS agents (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  service       TEXT NOT NULL CHECK (service IN ('etat-civil', 'population', 'admin')),
  mot_de_passe  TEXT NOT NULL,               -- empreinte scrypt, jamais le mot de passe
  principal     INTEGER NOT NULL DEFAULT 0,  -- 1 : gère les autres comptes administrateurs
  actif         INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS sessions (
  jeton         TEXT PRIMARY KEY,            -- empreinte SHA-256 du jeton
  agent_id      INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  expire_le     INTEGER NOT NULL
);

-- Comptes citoyens (facultatifs : une demande reste possible sans compte, par nom + téléphone).
CREATE TABLE IF NOT EXISTS citoyens (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  telephone     TEXT NOT NULL,
  mot_de_passe  TEXT NOT NULL,
  cree_le       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions_citoyens (
  jeton         TEXT PRIMARY KEY,
  citoyen_id    INTEGER NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
  expire_le     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS demandes (
  ref           TEXT PRIMARY KEY,            -- numéro de suivi AC-XXXXXXXX
  document      TEXT NOT NULL,
  service       TEXT NOT NULL,
  nom           TEXT NOT NULL,               -- demandeur
  telephone     TEXT NOT NULL,
  citoyen_id    INTEGER REFERENCES citoyens(id),  -- NULL : demande faite sans compte
  informations  TEXT NOT NULL,               -- champs du document (JSON)
  statut        TEXT NOT NULL DEFAULT 'recue'
                CHECK (statut IN ('recue', 'en_cours', 'a_completer', 'prete', 'delivree', 'rejetee')),
  date_limite   INTEGER NOT NULL,
  paye_le       INTEGER,
  acte          TEXT,                        -- contenu figé du document validé (JSON)
  code          TEXT UNIQUE,                 -- code de vérification du PDF
  vu_citoyen    INTEGER NOT NULL DEFAULT 1, -- 0 : le citoyen n'a pas encore vu que le document est prêt
  creee_le      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS demandes_service ON demandes (service, statut);

-- Justificatifs envoyés par le citoyen.
CREATE TABLE IF NOT EXISTS pieces (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom           TEXT NOT NULL,
  type          TEXT NOT NULL,
  contenu       BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS paiements (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE REFERENCES demandes(ref),
  montant       INTEGER NOT NULL,
  operateur     TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  paye_le       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS historique (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut        TEXT NOT NULL,
  message       TEXT NOT NULL DEFAULT '',
  agent_id      INTEGER REFERENCES agents(id),
  date          INTEGER NOT NULL
);
