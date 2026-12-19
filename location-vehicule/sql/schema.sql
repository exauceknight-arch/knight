-- Base de données de l'agence de location (MySQL 8+)
SET NAMES utf8mb4;

CREATE DATABASE IF NOT EXISTS location_vehicules
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE location_vehicules;

CREATE TABLE IF NOT EXISTS location (
    id             INT AUTO_INCREMENT PRIMARY KEY,
    bareme         VARCHAR(9)    NOT NULL,          -- '2024-2025' ou '2025-2026'
    client         VARCHAR(100)  NOT NULL,
    type_vehicule  VARCHAR(30)   NOT NULL,
    categorie      VARCHAR(20)   NOT NULL CHECK (categorie IN ('PRIVILEGIE', 'AUTRES')),
    prix_horaire   DECIMAL(10,2) NOT NULL CHECK (prix_horaire > 0),
    nb_heures      DECIMAL(8,2)  NOT NULL CHECK (nb_heures > 0),
    taux_remise    DECIMAL(5,2)  NOT NULL,          -- en %
    prix_brut      DECIMAL(12,2) NOT NULL,
    reduction      DECIMAL(12,2) NOT NULL,
    prix_net       DECIMAL(12,2) NOT NULL,
    date_location  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);
