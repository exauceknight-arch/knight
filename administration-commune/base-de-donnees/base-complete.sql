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
INSERT INTO "agents" VALUES(1,'exauce@equipe.local','Tshiyoyo Ilunga Exauce','admin','b65a5e9e8df070245d24766d135e8cab:1a7270b77f5e9331216c776de176c877b0beab773e3e5dc871eb2313467c82eb8d8991b24a35879edbed53379d4a8262f2341b20cf24ad106a157b22e5173884',1,1);
INSERT INTO "agents" VALUES(2,'heritier@equipe.local','Mukwanga Mbulungu Heritier','admin','55f61ce5d6c572ada3dd1cf908c3251f:c5e7092ff8d53071e9765ba156cdd087efddb82982a599a1311b778c2f340992bf43dbe954189d1a3e6eeaf4ddc1d1799c0307fae5e8db3f5e4354da619b428f',0,1);
INSERT INTO "agents" VALUES(3,'john.kalubadi@equipe.local','Kalubadi Kalubadi John','admin','ce51b18a8f5db0038b90f2b87fd562cd:3fca6dadd8dfcd08adfc7823e90b9c23cebe884a2c3f6ca542edeae282a51d4e3884c843727b60544e44fddfd48d3e53c0bebacf5d523b0b1d03bbd16efbc77d',0,1);
INSERT INTO "agents" VALUES(4,'jeanpaul.beya@equipe.local','Beya Longo Jean-Paul','admin','493b012a7070a3bac7a06f583bef033f:d71157bd6bdd0d066c2d1aa1ab4f93302de2e6c6b78f017e9e25f5a1790a5390a93c9f84b65926c3e91a18c73cd648bf674e7d0ca4a7e8f3c2a93df07cd7a631',0,1);
INSERT INTO "agents" VALUES(5,'anthony@equipe.local','Basukisa Lendo Anthony','admin','7f80db4746db1d96fc4ef8a59cd30e23:05ca2fe5e172b32f8990f0aee9c6c58196f175d6959f9a664d8225e2803055958c5d210510c951a49077e8c980684d760ab19e9038762038d8a67a10e171532b',0,1);
INSERT INTO "agents" VALUES(6,'admin-reserve1@equipe.local','Administrateur (réserve 1)','admin','a06a028c703154edfd80fe30b999243e:1959bb600a3da483776c981ce0a4e1e9961b8d8cdcc42b6be21823daba2b0ffac00c73731f5cc99684c5bcc4a639df9163d454757654c78a0e9b717177fe18ca',0,1);
INSERT INTO "agents" VALUES(7,'admin-reserve2@equipe.local','Administrateur (réserve 2)','admin','a2aedc0fc60a752dd5e908f29cd686b9:6e01177f3ed1274dfed7481ae35bed98649237900d1a0b19ecf8e3b406d01214b497dd678682c356c9e9415a04c0f08990080d8c322e3b13f5dfc56648964466',0,1);
INSERT INTO "agents" VALUES(8,'admin-reserve3@equipe.local','Administrateur (réserve 3)','admin','665e28a42cd73f529721926b4a8a19e3:4c5f60d19557b88377387b0d8fced164642aacca9863b979d69a7b525dac15d1d546d39797ba062a89b3c2d8cd8e0f9f0753aa545e55f73589cf2bf04304f4d7',0,1);
INSERT INTO "agents" VALUES(9,'admin-reserve4@equipe.local','Administrateur (réserve 4)','admin','3c5c51b7cb00bb7809fa643bd0c75395:a6eee0d72760012f83e84bc97995bc65bca10ac39a6a23d8dbbdc8318fb0e8eb8c3bd9d1497e432906b408f31072b7611d83a6f333804ec719a5beedd5daf5ce',0,1);
INSERT INTO "agents" VALUES(10,'admin-reserve5@equipe.local','Administrateur (réserve 5)','admin','cbfd90b3163dc269bae113240e2674b9:94d7ed19f3e923aefaa430cb5f2fe76dcca12fa069f5e08690e82fce682ff49329e96b59c939c3d6c8733ecba0acff2a6e7ee3e2fe17f9518c7f2d11c6d3be0e',0,1);
INSERT INTO "agents" VALUES(11,'agent.etatcivil@exemple.cd','Agent État civil','etat-civil','0ecce9ba979f6b487e7f55eb426aee6b:f0b358493a8495086279db3c1fe75ed1a34594f6773ee2973b6eefae01c99777736fa5efaa32d393d23c2c95638e62901c49925abe5f76e787b7005c6e7f9b4a',0,1);
INSERT INTO "agents" VALUES(12,'agent.population@exemple.cd','Agent Population','population','f063564745f46e11f68ea6d9dba50af7:f37ecb109a33ea1e7f2894c4e15e090c9de8f6ddecfe6611e51e725b8d5a6712d92cf8f86c576f963ffb7725730531d74526f3fca3749b46cc507d73bf52eaf1',0,1);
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
  vu_citoyen    INTEGER NOT NULL DEFAULT 1, -- 0 : le citoyen n'a pas encore vu que le document est prêt
  creee_le      INTEGER NOT NULL
);
INSERT INTO "demandes" VALUES('AC-00000001','naissance','etat-civil','Exemple Un','+243810000001',NULL,'{}','recue',1799343866380,NULL,NULL,NULL,1,1798307066380);
INSERT INTO "demandes" VALUES('AC-00000002','deces','etat-civil','Exemple Deux','+243810000002',NULL,'{}','en_cours',1799343866380,NULL,NULL,NULL,1,1798307066380);
INSERT INTO "demandes" VALUES('AC-00000003','bonne-vie','population','Exemple Trois','+243810000003',NULL,'{}','prete',1799343866380,NULL,NULL,NULL,1,1798307066380);
CREATE TABLE historique (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  statut        TEXT NOT NULL,
  message       TEXT NOT NULL DEFAULT '',
  agent_id      INTEGER REFERENCES agents(id),
  date          INTEGER NOT NULL
);
INSERT INTO "historique" VALUES(1,'AC-00000001','recue','Demande reçue',NULL,1798307066380);
INSERT INTO "historique" VALUES(2,'AC-00000002','recue','Demande reçue',NULL,1798307066380);
INSERT INTO "historique" VALUES(3,'AC-00000002','en_cours','Prise en charge',NULL,1798393466380);
INSERT INTO "historique" VALUES(4,'AC-00000003','recue','Demande reçue',NULL,1798307066380);
INSERT INTO "historique" VALUES(5,'AC-00000003','prete','Document prêt',NULL,1798479866380);
CREATE TABLE paiements (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL UNIQUE REFERENCES demandes(ref),
  montant       INTEGER NOT NULL,
  operateur     TEXT NOT NULL,
  transaction_id TEXT NOT NULL UNIQUE,
  paye_le       INTEGER NOT NULL
);
CREATE TABLE pieces (
  id            INTEGER PRIMARY KEY,
  ref           TEXT NOT NULL REFERENCES demandes(ref) ON DELETE CASCADE,
  nom           TEXT NOT NULL,
  type          TEXT NOT NULL,
  contenu       BLOB NOT NULL
);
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
