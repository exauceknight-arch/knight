-- MPD (Modèle Physique de Données) – Gestion des examens médicaux
-- SGBD cible : PostgreSQL 10+
-- Pour créer la base : CREATE DATABASE gestion_examens;  puis se connecter dessus (\c gestion_examens)

-- ===== Tables issues des entités =====

CREATE TABLE patient (
    id_pat        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom_pat       VARCHAR(50)  NOT NULL,
    postnom_pat   VARCHAR(50),
    prenom_pat    VARCHAR(50),
    sexe_pat      CHAR(1)      NOT NULL CHECK (sexe_pat IN ('M','F')),
    tel_pat       VARCHAR(20),
    adresse_pat   VARCHAR(150),
    date_naiss    DATE,
    age           INT CHECK (age >= 0),
    taille        NUMERIC(5,2),
    poids         NUMERIC(5,2)
);

CREATE TABLE dossier (
    num_dos       INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    date_ouv      DATE         NOT NULL,
    statut_dos    VARCHAR(20)  NOT NULL
);

CREATE TABLE personnel (
    id_per        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom_per       VARCHAR(50)  NOT NULL,
    postnom_per   VARCHAR(50),
    prenom_per    VARCHAR(50),
    fonction_per  VARCHAR(50),
    tel_per       VARCHAR(20),
    adresse       VARCHAR(150),
    specialite    VARCHAR(80)
);

CREATE TABLE examen (
    num_exa       INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom_exa       VARCHAR(100)  NOT NULL,
    descr_exa     TEXT,
    tarif_exa     NUMERIC(10,2) NOT NULL CHECK (tarif_exa >= 0)
);

CREATE TABLE paiement (
    num_pai       INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    montant_pai   NUMERIC(10,2) NOT NULL CHECK (montant_pai >= 0),
    date_pai      DATE          NOT NULL,
    mode_pai      VARCHAR(30),
    motif_pai     VARCHAR(150)
);

-- Nécessiter (père-fils) : num_exa cédé à prelevement
CREATE TABLE prelevement (
    code_pre      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    typ_pre       VARCHAR(50)  NOT NULL,
    date_pre      DATE         NOT NULL,
    statut_pre    VARCHAR(20),
    num_exa       INT          NOT NULL,
    CONSTRAINT fk_pre_exa FOREIGN KEY (num_exa) REFERENCES examen(num_exa)
);

CREATE TABLE resultat (
    num_res       INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    valeur_res    VARCHAR(100) NOT NULL,
    date_res      DATE         NOT NULL,
    obs_res       TEXT,
    statut_res    VARCHAR(20)
);

-- ===== Tables issues des relations =====

-- Posséder (fils-fils, 1,1 – 1,1) : un patient <-> un dossier
CREATE TABLE posseder (
    id_pat   INT NOT NULL,
    num_dos  INT NOT NULL,
    PRIMARY KEY (id_pat, num_dos),
    UNIQUE (id_pat),
    UNIQUE (num_dos),
    CONSTRAINT fk_pos_pat FOREIGN KEY (id_pat)  REFERENCES patient(id_pat),
    CONSTRAINT fk_pos_dos FOREIGN KEY (num_dos) REFERENCES dossier(num_dos)
);

-- Demander (père-père, 0,n – 0,n)
CREATE TABLE demander (
    id_pat   INT NOT NULL,
    num_exa  INT NOT NULL,
    PRIMARY KEY (id_pat, num_exa),
    CONSTRAINT fk_dem_pat FOREIGN KEY (id_pat)  REFERENCES patient(id_pat),
    CONSTRAINT fk_dem_exa FOREIGN KEY (num_exa) REFERENCES examen(num_exa)
);

-- Réaliser (père-père, 1,n – 0,n)
CREATE TABLE realiser (
    num_exa  INT NOT NULL,
    id_per   INT NOT NULL,
    PRIMARY KEY (num_exa, id_per),
    CONSTRAINT fk_rea_exa FOREIGN KEY (num_exa) REFERENCES examen(num_exa),
    CONSTRAINT fk_rea_per FOREIGN KEY (id_per)  REFERENCES personnel(id_per)
);

-- Concerner (père-père, 0,n – 0,n)
CREATE TABLE concerner (
    num_exa  INT NOT NULL,
    num_pai  INT NOT NULL,
    PRIMARY KEY (num_exa, num_pai),
    CONSTRAINT fk_con_exa FOREIGN KEY (num_exa) REFERENCES examen(num_exa),
    CONSTRAINT fk_con_pai FOREIGN KEY (num_pai) REFERENCES paiement(num_pai)
);

-- Produire (fils-fils, 0,1 – 1,1) : un prélèvement <-> un résultat
CREATE TABLE produire (
    code_pre INT NOT NULL,
    num_res  INT NOT NULL,
    PRIMARY KEY (code_pre, num_res),
    UNIQUE (code_pre),
    UNIQUE (num_res),
    CONSTRAINT fk_prod_pre FOREIGN KEY (code_pre) REFERENCES prelevement(code_pre),
    CONSTRAINT fk_prod_res FOREIGN KEY (num_res)  REFERENCES resultat(num_res)
);

-- Index sur les clés étrangères non couvertes par une clé primaire/unique
CREATE INDEX idx_prelevement_num_exa ON prelevement(num_exa);
CREATE INDEX idx_demander_num_exa    ON demander(num_exa);
CREATE INDEX idx_realiser_id_per     ON realiser(id_per);
CREATE INDEX idx_concerner_num_pai   ON concerner(num_pai);
