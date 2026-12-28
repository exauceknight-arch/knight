-- Base « Administration commune » : structure et données d'exemple FICTIVES.
-- Comptes agents de démonstration (mot de passe : demo-commune), à ne jamais utiliser en service réel.
PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE agents (
  id            INTEGER PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  nom           TEXT NOT NULL,
  service       TEXT NOT NULL CHECK (service IN ('etat-civil', 'population', 'admin')),
  mot_de_passe  TEXT NOT NULL,               -- empreinte scrypt, jamais le mot de passe
  principal     INTEGER NOT NULL DEFAULT 0,  -- 1 : gère les autres comptes administrateurs
  actif         INTEGER NOT NULL DEFAULT 1
);
INSERT INTO "agents" VALUES(1,'etatcivil@demo.local','Agent état civil (démo)','etat-civil','23f6f6e029c8b16816ad822ab476faef:f0b40f02ad090090959567fae69219d1d0459bec66abb8d69e7e1176669d619375cb3c460d8f0252d6b3ed6710ed08b2aacf19f9dc83bbed99377f1b409e3619',0,1);
INSERT INTO "agents" VALUES(2,'population@demo.local','Agent population (démo)','population','183eca9601dd715e1e71dd2503c4df9a:8fc400df8aba9ab089f0c0c7182da7380a25b11cbf06ea22f4105943176e3a7d84685460318ca54ab6e4cb0e0a1066e759e2ca13301324be02d2d6b376f2ab98',0,1);
INSERT INTO "agents" VALUES(3,'admin1@equipe.local','Administrateur 1','admin','6970f9446e8af1bab93d1dcd30530a68:2cb38a44f800cc168d74e2f749ec362a64d166c4a1033aaf25e1c67a490dbc027ae4165345dfda2e524471f5d5d5f274a9d01ac28168a67b883f84589c6839d3',1,1);
INSERT INTO "agents" VALUES(4,'admin2@equipe.local','Administrateur 2','admin','7aadfb92543e4e9b05d0c249103fc40e:b19b267b10298ed42b6e7f5eef204908c1c8d3e21c75dbfa671bee343cc96e111916e3efd1b1b6ede24dbc4ca6799836bfc9b8017f476abc1fad5e387916978e',0,1);
INSERT INTO "agents" VALUES(5,'admin3@equipe.local','Administrateur 3','admin','3fbaba18e05086f9c00905aa3904bd65:34e364da8ad8cb302a2c408feb1947e95901862d8984c56a835ceca4d33c58f09839ab5eb58c4e7f786f476f55f3c3e655c6786c93cc9e47cbf0cfb879177310',0,1);
INSERT INTO "agents" VALUES(6,'admin4@equipe.local','Administrateur 4','admin','825fa52fb0f2cf3f6f3cd3c275fe4e2a:1ffda46e5dfee11ad05a6c9df6b518a18828335606b76b20abd3915dd56746cb882076786851aaf18223c14aa8186f4b149a000148200a6c6353dc776b51a669',0,1);
INSERT INTO "agents" VALUES(7,'admin5@equipe.local','Administrateur 5','admin','38b17284b8c26bcc287fb4c8d4a1677d:93f43d25500a341ea1b086aff963f4faa04b74db07b58b8315dc11fb9e5ce2028861d4a2bb637669d3dced23cf3c3ddd6791c69e076991d75238b3d567f7415d',0,1);
INSERT INTO "agents" VALUES(8,'admin6@equipe.local','Administrateur 6','admin','1d1440a0eec9fd3c64a1d73d4b39b235:088cef985bc32fe835512cfa4a2835d67a34494efd6257f6e7f0d99c37acebd1799cc43ecfd710bd83f26b498704aa59b9c0347d8b6cbef06800e89ae463ea16',0,1);
INSERT INTO "agents" VALUES(9,'admin7@equipe.local','Administrateur 7','admin','c814ac6853281d1cdf6c44d945120ea6:0ee6f965bb25f88284159acdfcb31c0d4021786104264795ffc0cabce1821b3160a3f23532a038bdea03b0fd34680a486171fafbe2f18ed2372d06d3e52ce600',0,1);
INSERT INTO "agents" VALUES(10,'admin8@equipe.local','Administrateur 8','admin','a9bf06ee2206b37b36f058b15859de17:fed88bc0b84e8a1ae8ce550ece2448a118c50417346dde5682e52018b33838e5b1cb1e31c8c516d14e8f088a176d3abffa5c9985487b643241fcdb664357085e',0,1);
INSERT INTO "agents" VALUES(11,'admin9@equipe.local','Administrateur 9','admin','099958d2ef93fa67cae4db52a57674f9:63e3258731b9a7ffb5e12814e786407d6fc9d5fdcefc2732d4bd2e1abd787d21f1ede8d67c4b0df8ddb78b742cd77cea3813b95ff9d13a7aa61addba10db111e',0,1);
INSERT INTO "agents" VALUES(12,'admin10@equipe.local','Administrateur 10','admin','e70cface7e1d60b0c2316478b416b7e3:a414b5399b3cd2de97e62f7afb297acf9fb34967b9430a043451f525533c98dc4d114fd0152574319df278358604386b596aff649a00372e512f010ce2af646f',0,1);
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
INSERT INTO "demandes" VALUES('AC-78773C45','naissance','etat-civil','Citoyenne Fictive','0810000000',NULL,'{"personne":"PERSONNE Fictive Un","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple","registre":"Volume 0, folio 0 (fictif)"}','prete',1799243245938,1798465646001,'{"titre":"Attestation de naissance","commune":"Commune de Lemba","ref":"AC-78773C45","code":"B50384C18CEF","delivre_at":1798465645996,"signataire":"Agent état civil (démo)","service":"Service de l''état civil","responsable":"Officier de l''état civil","lignes":[["Nom complet de la personne née","PERSONNE Fictive Un"],["Sexe","Féminin"],["Date de naissance","15/01/2000"],["Lieu de naissance","Kinshasa"],["Nom complet du père","PÈRE Fictif"],["Nom complet de la mère","MÈRE Fictive"],["Nationalité","congolaise"],["Résidence : avenue","Exemple"],["Résidence : numéro","1"],["Résidence : quartier","Exemple"],["Résidence : commune","Exemple"],["Référence au registre","Volume 0, folio 0 (fictif)"]],"texte":"Je soussigné(e), ……………………, Bourgmestre de la Commune de Lemba, atteste par la présente qu''il ressort des documents en ma possession que la nommée PERSONNE Fictive Un, fille de PÈRE Fictif et de MÈRE Fictive, de nationalité congolaise, résidant sur l''avenue Exemple n° 1, quartier Exemple, dans la commune de Exemple, ville-province de Kinshasa, est effectivement née à Kinshasa, le quinzième jour du mois de janvier l''an deux mille."}','B50384C18CEF',1798465645938);
INSERT INTO "demandes" VALUES('AC-A59E563E','deces','etat-civil','Citoyen Fictif','0810000000',NULL,'{"personne":"PERSONNE Fictive Deux","sexe":"Masculin","date_deces":"2026-01-10","lieu_deces":"Kinshasa","declarant":"DÉCLARANT Fictif","lien":"Enfant"}','a_completer',1799675245947,NULL,NULL,NULL,1798465645947);
INSERT INTO "demandes" VALUES('AC-A62571DF','bonne-vie','population','Demandeur Fictif','0810000000',NULL,'{"personne":"PERSONNE Fictive Trois","sexe":"Féminin","date_naissance":"2000-01-15","lieu_naissance":"Kinshasa","pere":"PÈRE Fictif","mere":"MÈRE Fictive","nationalite":"congolaise","avenue":"Exemple","numero":"1","quartier":"Exemple","commune_residence":"Exemple"}','recue',1799675245951,NULL,NULL,NULL,1798465645951);
CREATE TABLE historique (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut        TEXT NOT NULL,
  message       TEXT NOT NULL DEFAULT '',
  agent_id      INTEGER REFERENCES agents(id),
  date          INTEGER NOT NULL
);
INSERT INTO "historique" VALUES(1,'AC-78773C45','recue','',NULL,1798465645939);
INSERT INTO "historique" VALUES(2,'AC-A59E563E','recue','',NULL,1798465645948);
INSERT INTO "historique" VALUES(3,'AC-A62571DF','recue','',NULL,1798465645953);
INSERT INTO "historique" VALUES(4,'AC-78773C45','en_cours','',1,1798465645994);
INSERT INTO "historique" VALUES(5,'AC-78773C45','prete','',1,1798465645998);
INSERT INTO "historique" VALUES(6,'AC-78773C45','prete','Paiement reçu (simulation)',NULL,1798465646002);
INSERT INTO "historique" VALUES(7,'AC-A59E563E','a_completer','Pièces manquantes : Certificat médical de décès.',1,1798465646006);
CREATE TABLE paiements (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE REFERENCES demandes(ref),
  montant       INTEGER NOT NULL,
  operateur     TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  paye_le       INTEGER NOT NULL
);
INSERT INTO "paiements" VALUES(1,'AC-78773C45',15,'M-Pesa','SIM-4BA38A2673AF1280',1798465646000);
CREATE TABLE pieces (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom           TEXT NOT NULL,
  type          TEXT NOT NULL,
  contenu       BLOB NOT NULL
);
INSERT INTO "pieces" VALUES(1,'AC-78773C45','piece-fictive.pdf','application/pdf',X'255044462D312E3420666963746966');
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
