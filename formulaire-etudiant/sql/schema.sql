-- Création de la base et de la table des étudiants (MySQL 8+)
CREATE DATABASE IF NOT EXISTS gestion_etudiants
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE gestion_etudiants;

CREATE TABLE IF NOT EXISTS etudiant (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    matricule       VARCHAR(20)  NOT NULL UNIQUE,
    nom             VARCHAR(50)  NOT NULL,
    prenom          VARCHAR(50)  NOT NULL,
    date_naissance  DATE         NOT NULL,
    sexe            CHAR(1)      NOT NULL CHECK (sexe IN ('M', 'F')),
    email           VARCHAR(100) NOT NULL,
    telephone       VARCHAR(20)  NOT NULL,
    filiere         VARCHAR(50)  NOT NULL,
    niveau          VARCHAR(5)   NOT NULL,
    date_creation   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);
