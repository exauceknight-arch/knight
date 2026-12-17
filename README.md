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

Le citoyen reçoit un SMS quand sa demande est reçue (avec son numéro de suivi), puis à chaque changement de statut.

Les messages passent par une file d'attente (table `notifications`) et partent aussitôt. Si l'envoi échoue, il est réessayé après 1 min, 5 min, 30 min puis 2 h, et abandonné après 5 tentatives. Un numéro refusé par le fournisseur est abandonné tout de suite. L'administrateur suit les envois et relance les échecs dans l'onglet **SMS** de l'espace agents. L'état des SMS apparaît aussi sur la fiche de chaque demande.

Les numéros sont mis au format international (`0812345678` → `+243812345678`). Les caractères absents de l'alphabet SMS standard (ê, «, °…) sont remplacés, pour que chaque SMS tienne en 160 caractères au lieu de 70.

Choisir le fournisseur avec `SMS_PROVIDER`. Si une variable requise manque, le serveur refuse de démarrer.

| `SMS_PROVIDER` | Variables | Remarques |
|---|---|---|
| `console` (défaut) | — | Aucun SMS réel : les messages s'affichent dans la console |
| `africastalking` | `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` (facultatif) | `AT_USERNAME=sandbox` utilise le bac à sable d'Africa's Talking |
| `twilio` | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, et `TWILIO_FROM` ou `TWILIO_MESSAGING_SERVICE_SID` | |
| `http` | `SMS_HTTP_URL`, `SMS_HTTP_TOKEN` (facultatif) | Pour un agrégateur local : `POST` JSON `{ "to", "message" }`, réponse 2xx = envoyé |

Exemple :

```bash
SMS_PROVIDER=africastalking AT_USERNAME=mon-compte AT_API_KEY=… AT_SENDER_ID=MAIRIE npm start
```

Avant la mise en service, vérifiez auprès du fournisseur choisi : la couverture des réseaux en RDC (Vodacom, Airtel, Orange, Africell), l'enregistrement du nom d'expéditeur et le prix par SMS. Les clés d'API se mettent dans les variables d'environnement du serveur, jamais dans le code.

## Structure

| Dossier | Contenu |
|---|---|
| `app/` | Application citoyens (`data.js` = catalogue, partagé avec le serveur) |
| `agent/` | Espace agents |
| `server/` | API, base de données, authentification, SMS (`sms.js` : file et envoi ; `sms-providers.js` : fournisseurs) |
| `test/` | Tests de l'API et des SMS |
