-- Base de données « Administration commune » — version MySQL (pour phpMyAdmin / hébergement classique).
-- Équivalent de schema.sql (SQLite), utilisé par l'application elle-même.
-- À importer tel quel dans phpMyAdmin (onglet SQL, coller, Exécuter).

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS historique;
DROP TABLE IF EXISTS paiements;
DROP TABLE IF EXISTS pieces;
DROP TABLE IF EXISTS demandes;
DROP TABLE IF EXISTS sessions_citoyens;
DROP TABLE IF EXISTS citoyens;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS agents;

-- Agents communaux : un seul service chacun ; « admin » voit les deux services.
CREATE TABLE agents (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  nom           VARCHAR(190) NOT NULL,
  service       ENUM('etat-civil', 'population', 'admin') NOT NULL,
  mot_de_passe  VARCHAR(255) NOT NULL,              -- empreinte scrypt, jamais le mot de passe
  principal     TINYINT(1) NOT NULL DEFAULT 0,       -- 1 : gère les autres comptes administrateurs
  actif         TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE sessions (
  jeton         VARCHAR(100) PRIMARY KEY,            -- empreinte SHA-256 du jeton
  agent_id      INT UNSIGNED NOT NULL,
  expire_le     BIGINT NOT NULL,
  FOREIGN KEY (agent_id) REFERENCES agents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Comptes citoyens (facultatifs : une demande reste possible sans compte, par nom + téléphone).
CREATE TABLE citoyens (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  nom           VARCHAR(190) NOT NULL,
  telephone     VARCHAR(30) NOT NULL,
  mot_de_passe  VARCHAR(255) NOT NULL,
  cree_le       BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE sessions_citoyens (
  jeton         VARCHAR(100) PRIMARY KEY,
  citoyen_id    INT UNSIGNED NOT NULL,
  expire_le     BIGINT NOT NULL,
  FOREIGN KEY (citoyen_id) REFERENCES citoyens(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE demandes (
  ref           VARCHAR(20) PRIMARY KEY,             -- numéro de suivi AC-XXXXXXXX
  document      VARCHAR(20) NOT NULL,
  service       VARCHAR(20) NOT NULL,
  nom           VARCHAR(190) NOT NULL,               -- demandeur
  telephone     VARCHAR(30) NOT NULL,
  citoyen_id    INT UNSIGNED NULL,                   -- NULL : demande faite sans compte
  informations  JSON NOT NULL,                       -- champs du document
  statut        ENUM('recue', 'en_cours', 'a_completer', 'prete', 'delivree', 'rejetee') NOT NULL DEFAULT 'recue',
  date_limite   BIGINT NOT NULL,
  paye_le       BIGINT NULL,
  acte          JSON NULL,                           -- contenu figé du document validé
  code          VARCHAR(20) UNIQUE,                  -- code de vérification du PDF
  vu_citoyen    TINYINT(1) NOT NULL DEFAULT 1,        -- 0 : le citoyen n'a pas encore vu que le document est prêt
  creee_le      BIGINT NOT NULL,
  FOREIGN KEY (citoyen_id) REFERENCES citoyens(id),
  INDEX demandes_service (service, statut)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- Justificatifs envoyés par le citoyen.
CREATE TABLE pieces (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref           VARCHAR(20) NOT NULL,
  nom           VARCHAR(200) NOT NULL,
  type          VARCHAR(50) NOT NULL,
  contenu       LONGBLOB NOT NULL,
  FOREIGN KEY (ref) REFERENCES demandes(ref) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE paiements (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref            VARCHAR(20) NOT NULL UNIQUE,
  montant        INT UNSIGNED NOT NULL,
  operateur      VARCHAR(50) NOT NULL,
  transaction_id VARCHAR(100) NOT NULL UNIQUE,
  paye_le        BIGINT NOT NULL,
  FOREIGN KEY (ref) REFERENCES demandes(ref)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE historique (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ref           VARCHAR(20) NOT NULL,
  statut        VARCHAR(20) NOT NULL,
  message       TEXT NOT NULL,
  agent_id      INT UNSIGNED NULL,
  date          BIGINT NOT NULL,
  FOREIGN KEY (ref) REFERENCES demandes(ref) ON DELETE CASCADE,
  FOREIGN KEY (agent_id) REFERENCES agents(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

SET FOREIGN_KEY_CHECKS = 1;
