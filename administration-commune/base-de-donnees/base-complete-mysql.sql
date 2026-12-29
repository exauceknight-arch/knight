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

-- Données actuelles (équipe + 3 demandes d'exemple).
INSERT INTO agents (id, email, nom, service, mot_de_passe, principal, actif) VALUES
  (2,'heritier@equipe.local','Mukwanga Mbulungu Heritier','admin','50643a8887da659a7cdbb296eccb5090:6cb8c81d6bfa592b05b4a31edf595aed1944815604fe53fcdb04522b33e2afd268a972a64a5fd515b51e5d036af701324aca977e932022909634034753c0de83',0,1),
  (3,'john.kalubadi@equipe.local','Kalubadi Kalubadi John','admin','59cdb6c10264f65e741fc346cf9efaff:889ab8541aab5145529641fcc6d67fa30133dc79cf9e7fa69be3b76037d7cdb3e9255e9fd1819e9d4f429ae1233287ae178c472bb89e5149caf011160630b58d',0,1),
  (4,'jeanpaul.beya@equipe.local','Beya Longo Jean-Paul','admin','eee25747a7f878d4c8ae01fe3e00e05b:46352b8e52f99d184800a77269254087fe91c1b189ab2e9b85b97f266215b29116aad632cd1d0e8343d850efa51f36e02d1f6fb4f90d4df0a78933a941dda5ac',0,1),
  (5,'anthony@equipe.local','Basukisa Lendo Anthony','admin','c839f3e5996596c50ead6518e47defcb:5043b7db85e8ede6a82c739f14a5035c8313fd830bcefbfd582dedabce0bf164022211b371e475a9eeb6f43c90579590bf49f48980ac16ffa2f5a5af78c67d74',0,1),
  (7,'admin-reserve2@equipe.local','Administrateur (réserve 2)','admin','feb78193be6f16538390c7b34ca901bf:11bc0e66d9455039ab4b83f8b91254bf1c0a0854f035d252edbc633019c1509d7821ee4279b69de5aa73e665d26f8e2b37f65dc73bcf3531c12edb31479ffa3c',0,1),
  (8,'admin-reserve3@equipe.local','Administrateur (réserve 3)','admin','16cfc3aeb554ff5bd6927d57eab1a443:b3d38126d7ba387811d349d41757e62057b77e85a451454486c87e5c5cda741fd67066b8dc7060c355187e5808c9dcbba079c3886753e270e051107ad580f9d6',0,1),
  (9,'admin-reserve4@equipe.local','Administrateur (réserve 4)','admin','ddcaa177d52cc300fc39869d75c84d34:fe9ddb42a06edbcb9364e17a73cf4ab36839f16bc8bb1525c83ae91192d055550fef4b055d3746ba85db4c94e0bc73564b7e2069706e9e5b1ba1cb6b678393eb',0,1),
  (10,'admin-reserve5@equipe.local','Administrateur (réserve 5)','admin','11ed7cd63258f4aac192b2ca46f1c075:b62b39d60162b0c7442ebb0ce25282383bd540497fc927e2f6ee96f45688f456ea05195f324ad74ec6158bd0ffbcd812c7cb20b7482d429ebe10df1673d1fa39',0,1),
  (11,'agent.etatcivil@exemple.cd','Agent État civil','etat-civil','0ecce9ba979f6b487e7f55eb426aee6b:f0b358493a8495086279db3c1fe75ed1a34594f6773ee2973b6eefae01c99777736fa5efaa32d393d23c2c95638e62901c49925abe5f76e787b7005c6e7f9b4a',0,1),
  (12,'agent.population@exemple.cd','Agent Population','population','f063564745f46e11f68ea6d9dba50af7:f37ecb109a33ea1e7f2894c4e15e090c9de8f6ddecfe6611e51e725b8d5a6712d92cf8f86c576f963ffb7725730531d74526f3fca3749b46cc507d73bf52eaf1',0,1),
  (13,'principal@commune.local','Tshiyoyo Ilunga Exauce','admin','cb6b822b56776e2f774e19ce263738ab:dd1aed8ee05f15880d247f2139cf03891e9b936dc41f45812b3db7000b0e5efca3326b10403ae7dacd005ecc0b167e23853c226aa001fa0a7cd69c86f6ae06cf',1,1),
  (14,'ange@equipe.local','Ange','admin','3c3ce0d52d2f3f3ca4f447f6c3d5351d:81526459a9629618a8a6dbafd98be33ad0c07842fd055bbde83ac6beff9c0b091bf620eb90892048c18edec884ecaa78a04036c5552e757b3502dfd374b671b7',0,1);
INSERT INTO demandes (ref, document, service, nom, telephone, citoyen_id, informations, statut, date_limite, paye_le, acte, code, vu_citoyen, creee_le) VALUES
  ('AC-00000001','naissance','etat-civil','Exemple Un','+243810000001',NULL,'{}','recue',1799343866380,NULL,NULL,NULL,1,1798307066380),
  ('AC-00000002','deces','etat-civil','Exemple Deux','+243810000002',NULL,'{}','en_cours',1799343866380,NULL,NULL,NULL,1,1798307066380),
  ('AC-00000003','bonne-vie','population','Exemple Trois','+243810000003',NULL,'{}','prete',1799343866380,NULL,NULL,NULL,1,1798307066380);
INSERT INTO historique (id, ref, statut, message, agent_id, date) VALUES
  (1,'AC-00000001','recue','Demande reçue',NULL,1798307066380),
  (2,'AC-00000002','recue','Demande reçue',NULL,1798307066380),
  (3,'AC-00000002','en_cours','Prise en charge',NULL,1798393466380),
  (4,'AC-00000003','recue','Demande reçue',NULL,1798307066380),
  (5,'AC-00000003','prete','Document prêt',NULL,1798479866380);
