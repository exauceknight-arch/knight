# Administration commune — application web

Demander, suivre, payer et recevoir en PDF, sans se déplacer :
attestation de naissance et acte de décès (service de l'état civil),
attestation de bonne vie et mœurs (service de la population).

## Lancer l'application

Il faut Node.js 22.5 ou plus récent. Il n'y a rien d'autre à installer.

Essai avec deux comptes de démonstration :

- Windows (PowerShell) : `$env:DEMO="1"; npm start`
- Linux / macOS : `DEMO=1 npm start`

Puis ouvrir http://localhost:3000 (citoyens) et http://localhost:3000/agent (agents).

| Compte de démonstration | Mot de passe |
|---|---|
| etatcivil@demo.local | demo-commune |
| population@demo.local | demo-commune |

Ces comptes sont réservés aux essais sur votre ordinateur. Pour un vrai compte :
`MDP="un mot de passe long" npm run agent -- email@commune "Nom" etat-civil`

Réglages : `PORT`, `COMMUNE` (nom affiché, ex. « Commune de Lemba »), `BOURGMESTRE` (nom
imprimé sur l'attestation de naissance), `BASE` (fichier de la base), `HOTE`
(par défaut `127.0.0.1`, accessible seulement depuis votre ordinateur).

### Scanner le QR code avec un téléphone

Le téléphone et l'ordinateur doivent être sur le même Wi-Fi. Remplacez `192.168.1.20`
par l'adresse de votre ordinateur. Créez d'abord vos propres comptes dans une base
séparée : n'utilisez pas les comptes de démonstration sur un réseau.

`HOTE=0.0.0.0 URL_PUBLIQUE=http://192.168.1.20:3000 BASE=donnees/reseau.sqlite npm start`

Tests : `npm test`

## Base de données

| Fichier | Contenu |
|---|---|
| `base-de-donnees/schema.sql` | Structure seule, utilisée par l'application |
| `base-de-donnees/base-complete.sql` | Structure et données d'exemple fictives |
| `base-de-donnees/commune-exemple.sqlite` | La même base, prête à ouvrir (par ex. avec DB Browser for SQLite) |

Lancer l'application sur la base d'exemple (copiez-la d'abord pour la garder intacte) :
`BASE=base-de-donnees/commune-exemple.sqlite npm start`

## Programme Java (facultatif)

Avec Java 11 ou plus récent, l'application étant lancée :

`java java/VerifierDocument.java CODE`

Il affiche le titre, la commune, le service et la référence du document.

## Compte citoyen

Facultatif : un citoyen peut créer un compte (« Créer un compte » dans le menu) pour
retrouver ses demandes sans ressaisir son numéro de suivi. Une demande reste aussi
possible sans compte, comme avant.

## Compte principal et gestion des comptes

Le premier compte créé par `npm run equipe` (`admin1@...`) est le **compte principal** :
lui seul voit l'onglet « Comptes » dans l'espace agents, où il peut créer un nouveau
compte, réinitialiser le mot de passe d'un autre compte ou le désactiver. Les mots de
passe générés ne s'affichent qu'une seule fois, à l'écran, et ne sont jamais écrits
dans un fichier du dépôt.

## Comptes de l'équipe

`npm run equipe` crée 10 comptes administrateurs (`admin1@equipe.local` à
`admin10@equipe.local`) et affiche leurs mots de passe. Un administrateur voit les
demandes des deux services. Dans la version en ligne, les comptes sont
`admin1@demo.local` à `admin10@demo.local` ; leurs mots de passe sont remis à l'équipe en
privé et ne sont ni affichés ni écrits dans le dépôt.

## Version en ligne (GitHub Pages)

`node outils/construire-en-ligne.js` fabrique le dossier `en-ligne/`, qui fonctionne sans
serveur : les données restent dans le navigateur du visiteur.

## Contenu

| Dossier | Rôle |
|---|---|
| `site/` | Pages web : citoyens et agents |
| `serveur/` | API, documents et tarifs (`documents.js`), PDF |
| `base-de-donnees/schema.sql` | La base de données (SQLite) |
| `test/` | Tests automatiques |
| `CAHIER_DES_CHARGES.md` | Les six points du cahier des charges |

## Limites de cette version

C'est un prototype de démonstration : le paiement est simulé, les PDF portent la
mention « SPÉCIMEN », il n'y a pas de SMS, et les tarifs et délais sont des exemples.
Il ne doit pas être mis en ligne avec de vraies données avant un hébergement HTTPS,
un audit de sécurité et l'accord officiel de la commune.
