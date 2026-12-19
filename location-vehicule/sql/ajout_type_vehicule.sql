-- À exécuter UNE SEULE FOIS si la table location existait déjà avant l'ajout du type de véhicule :
--   mysql -u root -p < sql/ajout_type_vehicule.sql
USE location_vehicules;
ALTER TABLE location
  ADD COLUMN type_vehicule VARCHAR(30) NOT NULL DEFAULT 'Voiture' AFTER client;
