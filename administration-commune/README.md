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

Tests : `npm test`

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
