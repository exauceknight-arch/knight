-- MPD (Modèle Physique de Données) – Gestion des examens médicaux
-- SGBD cible : MySQL / MariaDB (InnoDB)

CREATE DATABASE IF NOT EXISTS gestion_examens CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE gestion_examens;

-- ===== Tables issues des entités =====

CREATE TABLE PATIENT (
    Id_PAT        INT AUTO_INCREMENT PRIMARY KEY,
    Nom_PAT       VARCHAR(50)  NOT NULL,
    Postnom_PAT   VARCHAR(50),
    Prenom_PAT    VARCHAR(50),
    Sexe_PAT      CHAR(1)      NOT NULL CHECK (Sexe_PAT IN ('M','F')),
    Tel_PAT       VARCHAR(20),
    Adresse_PAT   VARCHAR(150),
    Date_Naiss    DATE,
    Age           INT,
    Taille        DECIMAL(5,2),
    Poids         DECIMAL(5,2)
) ENGINE=InnoDB;

CREATE TABLE DOSSIER (
    Num_Dos       INT AUTO_INCREMENT PRIMARY KEY,
    Date_ouv      DATE         NOT NULL,
    Statut_Dos    VARCHAR(20)  NOT NULL
) ENGINE=InnoDB;

CREATE TABLE PERSONNEL (
    Id_PER        INT AUTO_INCREMENT PRIMARY KEY,
    Nom_PER       VARCHAR(50)  NOT NULL,
    Postnom_PER   VARCHAR(50),
    Prenom_PER    VARCHAR(50),
    Fonction_PER  VARCHAR(50),
    Tel_PER       VARCHAR(20),
    Adresse       VARCHAR(150),
    Specialite    VARCHAR(80)
) ENGINE=InnoDB;

CREATE TABLE EXAMEN (
    Num_EXA       INT AUTO_INCREMENT PRIMARY KEY,
    Nom_EXA       VARCHAR(100) NOT NULL,
    Descr_EXA     TEXT,
    Tarif_EXA     DECIMAL(10,2) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE PAIEMENT (
    Num_PAI       INT AUTO_INCREMENT PRIMARY KEY,
    Montant_PAI   DECIMAL(10,2) NOT NULL,
    Date_PAI      DATE          NOT NULL,
    Mode_PAI      VARCHAR(30),
    Motif_PAI     VARCHAR(150)
) ENGINE=InnoDB;

-- Nécessiter (père-fils) : Num_EXA cédé à PRELEVEMENT
CREATE TABLE PRELEVEMENT (
    Code_PRE      INT AUTO_INCREMENT PRIMARY KEY,
    Typ_PRE       VARCHAR(50)  NOT NULL,
    Date_PRE      DATE         NOT NULL,
    Statut_PRE    VARCHAR(20),
    Num_EXA       INT          NOT NULL,
    CONSTRAINT fk_pre_exa FOREIGN KEY (Num_EXA) REFERENCES EXAMEN(Num_EXA)
) ENGINE=InnoDB;

CREATE TABLE RESULTAT (
    Num_RES       INT AUTO_INCREMENT PRIMARY KEY,
    Valeur_RES    VARCHAR(100) NOT NULL,
    Date_RES      DATE         NOT NULL,
    OBS_RES       TEXT,
    Statut_RES    VARCHAR(20)
) ENGINE=InnoDB;

-- ===== Tables issues des relations =====

-- Posséder (fils-fils, 1,1 – 1,1) : un patient <-> un dossier
CREATE TABLE POSSEDER (
    Id_PAT   INT NOT NULL,
    Num_Dos  INT NOT NULL,
    PRIMARY KEY (Id_PAT, Num_Dos),
    UNIQUE (Id_PAT),
    UNIQUE (Num_Dos),
    CONSTRAINT fk_pos_pat FOREIGN KEY (Id_PAT)  REFERENCES PATIENT(Id_PAT),
    CONSTRAINT fk_pos_dos FOREIGN KEY (Num_Dos) REFERENCES DOSSIER(Num_Dos)
) ENGINE=InnoDB;

-- Demander (père-père, 0,n – 0,n)
CREATE TABLE DEMANDER (
    Id_PAT   INT NOT NULL,
    Num_EXA  INT NOT NULL,
    PRIMARY KEY (Id_PAT, Num_EXA),
    CONSTRAINT fk_dem_pat FOREIGN KEY (Id_PAT)  REFERENCES PATIENT(Id_PAT),
    CONSTRAINT fk_dem_exa FOREIGN KEY (Num_EXA) REFERENCES EXAMEN(Num_EXA)
) ENGINE=InnoDB;

-- Réaliser (père-père, 1,n – 0,n)
CREATE TABLE REALISER (
    Num_EXA  INT NOT NULL,
    Id_PER   INT NOT NULL,
    PRIMARY KEY (Num_EXA, Id_PER),
    CONSTRAINT fk_rea_exa FOREIGN KEY (Num_EXA) REFERENCES EXAMEN(Num_EXA),
    CONSTRAINT fk_rea_per FOREIGN KEY (Id_PER)  REFERENCES PERSONNEL(Id_PER)
) ENGINE=InnoDB;

-- Concerner (père-père, 0,n – 0,n)
CREATE TABLE CONCERNER (
    Num_EXA  INT NOT NULL,
    Num_PAI  INT NOT NULL,
    PRIMARY KEY (Num_EXA, Num_PAI),
    CONSTRAINT fk_con_exa FOREIGN KEY (Num_EXA) REFERENCES EXAMEN(Num_EXA),
    CONSTRAINT fk_con_pai FOREIGN KEY (Num_PAI) REFERENCES PAIEMENT(Num_PAI)
) ENGINE=InnoDB;

-- Produire (fils-fils, 0,1 – 1,1) : un prélèvement <-> un résultat
CREATE TABLE PRODUIRE (
    Code_PRE INT NOT NULL,
    Num_RES  INT NOT NULL,
    PRIMARY KEY (Code_PRE, Num_RES),
    UNIQUE (Code_PRE),
    UNIQUE (Num_RES),
    CONSTRAINT fk_prod_pre FOREIGN KEY (Code_PRE) REFERENCES PRELEVEMENT(Code_PRE),
    CONSTRAINT fk_prod_res FOREIGN KEY (Num_RES)  REFERENCES RESULTAT(Num_RES)
) ENGINE=InnoDB;
