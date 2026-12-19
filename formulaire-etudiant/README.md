# Formulaire Étudiant (Java Swing + MySQL)

## 1. Préparer MySQL
Démarre MySQL, puis crée la base et la table :
```bash
mysql -u root -p < sql/schema.sql
```
Ouvre `db.properties` et mets ton utilisateur et ton mot de passe MySQL.

## 2. Lancer dans VS Code
1. Installe l'extension **Extension Pack for Java**.
2. Ouvre le dossier `formulaire-etudiant` (Fichier > Ouvrir le dossier).
3. Ouvre `src/FormulaireEtudiant.java` et appuie sur **F5**.

Le pilote MySQL (`lib/mysql-connector-j-9.1.0.jar`) est déjà référencé dans `.vscode/settings.json`.

## 3. Lancer en ligne de commande
Depuis le dossier `formulaire-etudiant` :
```bash
javac -cp "lib/*" -d bin src/*.java
java -cp "bin:lib/*" FormulaireEtudiant      # Linux / macOS
java -cp "bin;lib/*" FormulaireEtudiant      # Windows
```
