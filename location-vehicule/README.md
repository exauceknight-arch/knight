# Location de véhicules (Java Swing + MySQL)

Deux programmes événementiels (un par examen) :

| Classe | Examen | Remise Privilégié | Remise Autres |
|---|---|---|---|
| `LocationVehicule2024` | 2024-2025 | 15 % | 0 % |
| `FacturationLocation2025` | 2025-2026 | 11 % | 5 % |

Type de véhicule et catégorie du client choisis dans des listes déroulantes (JComboBox).

Boutons : **Prix Net** (calcule, affiche et enregistre dans MySQL), **Annuler** (vide le formulaire),
**Fermer** (quitte l'application), **Supprimer la location** (efface la ligne choisie dans l'historique).

## 1. Préparer MySQL
```bash
mysql -u root -p < sql/schema.sql
```
Si tu avais déjà créé la base avant l'ajout du type de véhicule, exécute aussi une seule fois :
```bash
mysql -u root -p < sql/ajout_type_vehicule.sql
```
Puis mets ton utilisateur et ton mot de passe MySQL dans `db.properties`.

## 2. Lancer dans VS Code
Ouvre le dossier `location-vehicule`, puis dans « Exécuter et déboguer » choisis
**Examen 2024-2025** ou **Examen 2025-2026** et appuie sur **F5**.

## 3. Lancer en ligne de commande
```bash
javac -cp "lib/*" -d bin src/*.java
java -cp "bin:lib/*" FacturationLocation2025     # Windows : "bin;lib/*"
```
