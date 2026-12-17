# Mes Documents Communaux — Kinshasa

Plateforme pour les documents délivrés par les communes de Kinshasa :

- **Application citoyens** (site + application installable, consultation hors ligne) : catalogue des documents, pièces à apporter, dépôt d'une demande, suivi par numéro de suivi et téléphone.
- **Espace agents** (`/agent/`) : chaque agent traite les demandes de sa commune (prise en charge, demande de pièces, prête à retirer, retirée, rejet). Le citoyen est prévenu à chaque étape.
- **Administration** : création et désactivation des comptes agents, statistiques par commune.

La proposition complète se trouve dans [`docs/PROPOSITION.md`](docs/PROPOSITION.md).

## Démarrer

Node.js 22.5 ou plus récent. Aucune dépendance à installer : la base SQLite est intégrée à Node.

```bash
# 1. Créer le premier administrateur (le mot de passe est demandé)
npm run create-agent -- --admin --email admin@exemple.cd --nom "Administrateur"

# 2. (facultatif) Créer un agent communal en ligne de commande, ou depuis l'espace admin
npm run create-agent -- --email agent.lemba@exemple.cd --nom "Agent Lemba" --commune Lemba

# 3. Lancer le serveur
npm start
#   Citoyens : http://localhost:3000/
#   Agents   : http://localhost:3000/agent/

# Tests de l'API
npm test
```

Variables d'environnement :

| Variable | Rôle | Par défaut |
|---|---|---|
| `PORT` | Port HTTP | `3000` |
| `DB_FILE` | Fichier de la base SQLite | `data/mdc.sqlite` |
| `COOKIE_SECURE` | Mettre `1` en production derrière HTTPS | non défini |

## API

| Méthode | Chemin | Accès | Rôle |
|---|---|---|---|
| GET | `/api/catalogue` | public | Communes, documents, statuts |
| POST | `/api/demandes` | public | Dépôt d'une demande → numéro de suivi |
| GET | `/api/demandes/:ref?tel=…` | public | Suivi (numéro **et** téléphone exigés) |
| POST | `/api/agent/login`, `/api/agent/logout` | — | Session (cookie HttpOnly, 12 h) |
| GET | `/api/agent/demandes` | agent | Liste filtrable (statut, document, recherche) |
| GET | `/api/agent/demandes/:ref` | agent | Détail et historique |
| POST | `/api/agent/demandes/:ref/statut` | agent | Changement de statut (+ message au citoyen) |
| GET | `/api/agent/stats` | agent | Statistiques |
| GET/POST/PATCH | `/api/admin/agents` | admin | Gestion des comptes |

Cycle d'une demande : `envoyee → traitement → prete → retiree`, avec `complement` (pièces manquantes) et `rejetee`. Le serveur refuse les sauts d'étape. Un message est obligatoire pour demander des pièces ou rejeter.

## Sécurité

- Un agent ne voit que les demandes de sa commune. L'administrateur voit toutes les communes.
- Mots de passe hachés (scrypt), sessions stockées hachées, cookie `HttpOnly` et `SameSite=Strict`, 10 tentatives de connexion par quart d'heure.
- Le suivi public ne renvoie ni le nom ni le téléphone.

## SMS

Chaque changement de statut ajoute un message dans la table `notifications`. **Aucune passerelle SMS n'est encore branchée** : les messages restent en file et s'affichent dans la console du serveur. Il faut brancher la passerelle choisie dans `server/sms.js`.

## Structure

| Dossier | Contenu |
|---|---|
| `app/` | Application citoyens (`data.js` = catalogue, partagé avec le serveur) |
| `agent/` | Espace agents |
| `server/` | API, base de données, authentification, SMS |
| `test/` | Tests de l'API |
