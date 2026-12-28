-- Base « Administration commune » : structure et données d'exemple FICTIVES.
-- Comptes agents de démonstration (mot de passe : demo-commune), à ne jamais utiliser en service réel.
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE agents (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  service       TEXT NOT NULL CHECK (service IN ('etat-civil', 'population', 'admin')),
  mot_de_passe  TEXT NOT NULL                -- empreinte scrypt, jamais le mot de passe
);
INSERT INTO "agents" VALUES(1,'etatcivil@demo.local','Agent état civil (démo)','etat-civil','86d144ed566e4e530e0bbb585cdd3845:3ef31edc64576a5049bb4d2dbea26c27211a0743b825d6dd5bfa5c513524bdcf6cff37ec001623fbc8cc8a47a312b8a79aea17cacfc6585e773d74d13921c851');
INSERT INTO "agents" VALUES(2,'population@demo.local','Agent population (démo)','population','a9134118ad847b5b5c0ea58e7da5be29:f92b4a88a9b6d1924aa7460149c2038561606843256b44c108de4def01b3a4766529cdf68bc36e90e98bf9a81d40f1b6433043985fe7c6482332704f712b4e63');
CREATE TABLE citoyens (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  telephone     TEXT NOT NULL,
  mot_de_passe  TEXT NOT NULL,
  cree_le       INTEGER NOT NULL
);
CREATE TABLE demandes (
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
  creee_le      INTEGER NOT NULL
);
INSERT INTO "demandes" VALUES('AC-8F7E0DCA','naissance','etat-civil','Citoyenne Fictive','0810000000',NULL,'{"personne":"PERSONNE Fictive Un","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple","registre":"Volume 0, folio 0 (fictif)"}','prete',1799241915648,1798464315735,'{"titre":"Attestation de naissance","commune":"Commune de Lemba","ref":"AC-8F7E0DCA","code":"64863106FE53","delivre_at":1798464315730,"signataire":"Agent état civil (démo)","service":"Service de l''état civil","responsable":"Officier de l''état civil","lignes":[["Nom complet de la personne née","PERSONNE Fictive Un"],["Sexe","Féminin"],["Date de naissance","15/01/2000"],["Lieu de naissance","Kinshasa"],["Nom complet du père","PÈRE Fictif"],["Nom complet de la mère","MÈRE Fictive"],["Nationalité","congolaise"],["Résidence : avenue","Exemple"],["Résidence : numéro","1"],["Résidence : quartier","Exemple"],["Résidence : commune","Exemple"],["Référence au registre","Volume 0, folio 0 (fictif)"]],"texte":"Je soussigné(e), ……………………, Bourgmestre de la Commune de Lemba, atteste par la présente qu''il ressort des documents en ma possession que la nommée PERSONNE Fictive Un, fille de PÈRE Fictif et de MÈRE Fictive, de nationalité congolaise, résidant sur l''avenue Exemple n° 1, quartier Exemple, dans la commune de Exemple, ville-province de Kinshasa, est effectivement née à Kinshasa, le quinzième jour du mois de janvier l''an deux mille."}','64863106FE53',1798464315648);
INSERT INTO "demandes" VALUES('AC-A9474AAD','deces','etat-civil','Citoyen Fictif','0810000000',NULL,'{"personne":"PERSONNE Fictive Deux","sexe":"Masculin","date_deces":"2026-01-10","lieu_deces":"Kinshasa","declarant":"DÉCLARANT Fictif","lien":"Enfant"}','a_completer',1799673915659,NULL,NULL,NULL,1798464315659);
INSERT INTO "demandes" VALUES('AC-8EC0AB70','bonne-vie','population','Demandeur Fictif','0810000000',NULL,'{"personne":"PERSONNE Fictive Trois","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple"}','recue',1799673915663,NULL,NULL,NULL,1798464315663);
CREATE TABLE historique (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut        TEXT NOT NULL,
  message       TEXT NOT NULL DEFAULT '',
  agent_id      INTEGER REFERENCES agents(id),
  date          INTEGER NOT NULL
);
INSERT INTO "historique" VALUES(1,'AC-8F7E0DCA','recue','',NULL,1798464315650);
INSERT INTO "historique" VALUES(2,'AC-A9474AAD','recue','',NULL,1798464315660);
INSERT INTO "historique" VALUES(3,'AC-8EC0AB70','recue','',NULL,1798464315664);
INSERT INTO "historique" VALUES(4,'AC-8F7E0DCA','en_cours','',1,1798464315727);
INSERT INTO "historique" VALUES(5,'AC-8F7E0DCA','prete','',1,1798464315732);
INSERT INTO "historique" VALUES(6,'AC-8F7E0DCA','prete','Paiement reçu (simulation)',NULL,1798464315736);
INSERT INTO "historique" VALUES(7,'AC-A9474AAD','a_completer','Pièces manquantes : Certificat médical de décès.',1,1798464315740);
CREATE TABLE paiements (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE REFERENCES demandes(ref),
  montant       INTEGER NOT NULL,
  operateur     TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  paye_le       INTEGER NOT NULL
);
INSERT INTO "paiements" VALUES(1,'AC-8F7E0DCA',15000,'M-Pesa','SIM-034D95E972287560',1798464315735);
CREATE TABLE pieces (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom           TEXT NOT NULL,
  type          TEXT NOT NULL,
  contenu       BLOB NOT NULL
);
INSERT INTO "pieces" VALUES(1,'AC-8F7E0DCA','piece-fictive.pdf','application/pdf',X'255044462D312E3420666963746966');
CREATE TABLE sessions (
  jeton         TEXT PRIMARY KEY,            -- empreinte SHA-256 du jeton
  agent_id      INTEGER NOT NULL REFERENCES agents(id) ON DELETE CASCADE,
  expire_le     INTEGER NOT NULL
);
CREATE TABLE sessions_citoyens (
  jeton         TEXT PRIMARY KEY,
  citoyen_id    INTEGER NOT NULL REFERENCES citoyens(id) ON DELETE CASCADE,
  expire_le     INTEGER NOT NULL
);
CREATE INDEX demandes_service ON demandes (service, statut);
COMMIT;
