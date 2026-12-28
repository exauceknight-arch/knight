-- Base « Administration commune » : structure et données d'exemple FICTIVES.
-- Comptes de démonstration (mot de passe : demo-commune), à ne jamais utiliser en service réel.
-- Créer la base :  sqlite3 commune.sqlite < base-complete.sql
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE agents (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  service       TEXT NOT NULL CHECK (service IN ('etat-civil', 'population', 'admin')),
  mot_de_passe  TEXT NOT NULL                -- empreinte scrypt, jamais le mot de passe
);
INSERT INTO "agents" VALUES(1,'etatcivil@demo.local','Agent état civil (démo)','etat-civil','f390dd5448a8f19ba6678c400b83658d:4c8fff6a2e22e307fdd329340c7c96ee5054369e98ecc043e207b94a285b5db7bccdf2db78068baa6000f45e3147d9486b92303fc4b37a631eade7d71d5f2380');
INSERT INTO "agents" VALUES(2,'population@demo.local','Agent population (démo)','population','8b4edf61a07007455d5227c39118779d:6d15538ffa6436aceaef43561a911741342c09b98f19a5f623a20a6ae8f1731ab302f378f19d783642ed63ca512eb7236cd4c38187ed0972206b2b7f51bd74c2');
CREATE TABLE demandes (
  ref           TEXT PRIMARY KEY,            -- numéro de suivi AC-XXXXXXXX
  document      TEXT NOT NULL,
  service       TEXT NOT NULL,
  nom           TEXT NOT NULL,               -- demandeur
  telephone     TEXT NOT NULL,
  informations  TEXT NOT NULL,               -- champs du document (JSON)
  statut        TEXT NOT NULL DEFAULT 'recue'
                CHECK (statut IN ('recue', 'en_cours', 'a_completer', 'prete', 'delivree', 'rejetee')),
  date_limite   INTEGER NOT NULL,
  paye_le       INTEGER,
  acte          TEXT,                        -- contenu figé du document validé (JSON)
  code          TEXT UNIQUE,                 -- code de vérification du PDF
  creee_le      INTEGER NOT NULL
);
INSERT INTO "demandes" VALUES('AC-BCDCD803','naissance','etat-civil','Citoyenne Fictive','0810000000','{"personne":"PERSONNE Fictive Un","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple","registre":"Volume 0, folio 0 (fictif)"}','prete',1799239695948,1798462096007,'{"titre":"Attestation de naissance","commune":"Commune de démonstration","ref":"AC-BCDCD803","code":"31990EA4DD42","delivre_at":1798462096003,"signataire":"Agent état civil (démo)","service":"Service de l''état civil","responsable":"Officier de l''état civil","lignes":[["Nom complet de la personne née","PERSONNE Fictive Un"],["Sexe","Féminin"],["Date de naissance","15/01/2000"],["Lieu de naissance","Kinshasa"],["Nom complet du père","PÈRE Fictif"],["Nom complet de la mère","MÈRE Fictive"],["Nationalité","congolaise"],["Résidence : avenue","Exemple"],["Résidence : numéro","1"],["Résidence : quartier","Exemple"],["Résidence : commune","Exemple"],["Référence au registre","Volume 0, folio 0 (fictif)"]],"texte":"Je soussigné(e), ……………………, Bourgmestre de la Commune de démonstration, atteste par la présente qu''il ressort des documents en ma possession que la nommée PERSONNE Fictive Un, fille de PÈRE Fictif et de MÈRE Fictive, de nationalité congolaise, résidant sur l''avenue Exemple n° 1, quartier Exemple, dans la commune de Exemple, ville-province de Kinshasa, est effectivement née à Kinshasa, le quinzième jour du mois de janvier l''an deux mille."}','31990EA4DD42',1798462095948);
INSERT INTO "demandes" VALUES('AC-F8E6101B','deces','etat-civil','Citoyen Fictif','0810000000','{"personne":"PERSONNE Fictive Deux","sexe":"Masculin","date_deces":"2026-01-10","lieu_deces":"Kinshasa","declarant":"DÉCLARANT Fictif","lien":"Enfant"}','a_completer',1799671695957,NULL,NULL,NULL,1798462095957);
INSERT INTO "demandes" VALUES('AC-EA481FD0','bonne-vie','population','Demandeur Fictif','0810000000','{"personne":"PERSONNE Fictive Trois","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple"}','recue',1799671695960,NULL,NULL,NULL,1798462095960);
CREATE TABLE historique (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut        TEXT NOT NULL,
  message       TEXT NOT NULL DEFAULT '',
  agent_id      INTEGER REFERENCES agents(id),
  date          INTEGER NOT NULL
);
INSERT INTO "historique" VALUES(1,'AC-BCDCD803','recue','',NULL,1798462095949);
INSERT INTO "historique" VALUES(2,'AC-F8E6101B','recue','',NULL,1798462095958);
INSERT INTO "historique" VALUES(3,'AC-EA481FD0','recue','',NULL,1798462095961);
INSERT INTO "historique" VALUES(4,'AC-BCDCD803','en_cours','',1,1798462096001);
INSERT INTO "historique" VALUES(5,'AC-BCDCD803','prete','',1,1798462096005);
INSERT INTO "historique" VALUES(6,'AC-BCDCD803','prete','Paiement reçu (simulation)',NULL,1798462096008);
INSERT INTO "historique" VALUES(7,'AC-F8E6101B','a_completer','Pièces manquantes : Certificat médical de décès.',1,1798462096011);
CREATE TABLE paiements (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE REFERENCES demandes(ref),
  montant       INTEGER NOT NULL,
  operateur     TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  paye_le       INTEGER NOT NULL
);
INSERT INTO "paiements" VALUES(1,'AC-BCDCD803',15000,'M-Pesa','SIM-F16D8C550B814026',1798462096007);
CREATE TABLE pieces (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom           TEXT NOT NULL,
  type          TEXT NOT NULL,
  contenu       BLOB NOT NULL
);
INSERT INTO "pieces" VALUES(1,'AC-BCDCD803','piece-fictive.pdf','application/pdf',X'255044462D312E3420666963746966');
CREATE TABLE sessions (
  jeton         TEXT PRIMARY KEY,            -- empreinte SHA-256 du jeton
  agent_id      INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  expire_le     INTEGER NOT NULL
);
CREATE INDEX demandes_service ON demandes (service, statut);
COMMIT;
