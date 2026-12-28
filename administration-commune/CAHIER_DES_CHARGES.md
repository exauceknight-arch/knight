---
title: "Administration commune — Cahier des charges"
lang: fr
---

Les montants, délais et tarifs de ce document sont des **hypothèses de travail** à vérifier avant toute présentation officielle.

# 1. Description du projet

## Le problème

Pour obtenir une attestation de naissance, une attestation de bonne vie et mœurs ou un acte de décès, le citoyen doit se rendre à la commune, souvent plusieurs fois. La récupération est incertaine sur trois plans :

| Incertitude | Aujourd'hui | Réponse de la solution |
|---|---|---|
| **En jours** : quand sera-ce prêt ? | Aucune date connue | Délai annoncé, date limite enregistrée, retards signalés aux agents |
| **En fonction** : qui s'en occupe ? | Le citoyen ne sait pas à qui s'adresser | Service et responsable affichés, chaque étape datée |
| **En documents** : que manque-t-il ? | Découvert au guichet | Liste des pièces, envoi en ligne, pièces manquantes désignées par l'agent |

## Le but

Permettre au citoyen de faire sa demande **sans se déplacer** : la commune signale si le document est **prêt** ou **à compléter**, le paiement se fait en ligne et le document est reçu en **PDF**.

## Les documents et les services

| Document | Service | Tarif (exemple) | Délai (jours ouvrables) |
|---|---|---|---|
| Attestation de naissance | État civil | 15 000 FC | 2 à 7 |
| Acte de décès | État civil | 15 000 FC | 2 à 10 |
| Attestation de bonne vie et mœurs | Population | 10 000 FC | 3 à 10 |

Les deux services sont séparés : un agent ne voit que les demandes du sien.

## Le parcours

1. Le citoyen remplit la demande et reçoit un numéro de suivi.
2. Il envoie ses pièces (PDF, JPEG ou PNG).
3. L'agent prend en charge, puis marque **à compléter**, **prêt** ou **rejeté**.
4. Quand le document est prêt, le citoyen paie. Il ne paie donc pas un document qui n'existe pas.
5. Il télécharge le PDF. Un tiers peut vérifier son authenticité avec le code imprimé.

## Exigences

- **Fonctionnelles** : demande, suivi, envoi des pièces, traitement par service, paiement, PDF, vérification.
- **Non fonctionnelles** : utilisable sur téléphone, mots de passe chiffrés, accès limité par service, sauvegarde quotidienne, disponibilité visée de 99 %.
- **Juridiques** : valeur du document électronique et de la signature, protection des données personnelles, règles des marchés publics. En République démocratique du Congo, examiner avec un juriste le Code du numérique (2023) et la loi sur les marchés publics (2010).

# 2. Plan de financement

## Besoins de départ (en dollars américains)

| Poste | Montant |
|---|---:|
| Analyse et conception | 1 500 |
| Développement de l'application | 6 000 |
| Tests, sécurité et audit | 1 500 |
| Juridique et création de l'entreprise | 1 000 |
| Matériel (2 ordinateurs, scanner, connexion) | 2 000 |
| Pilote dans une commune (formation, accompagnement) | 2 000 |
| Imprévus (10 %) | 1 400 |
| **Total de l'investissement** | **15 400** |

## Ressources envisagées

Le besoin à couvrir est de 20 000 $ : le déficit prévu la première année (18 100 $) et une marge de trésorerie.

| Source | Montant |
|---|---:|
| Apport des porteurs du projet | 5 000 |
| Proches et associés | 3 000 |
| Concours ou subvention d'innovation | 7 000 |
| Prêt ou microcrédit | 5 000 |
| **Total** | **20 000** |

Une avance de l'État à la signature du marché réduirait le besoin de prêt.

# 3. Les différentes étapes

| Étape | Contenu | Durée indicative | Résultat attendu |
|---|---|---|---|
| 1. Étude | Visite de la commune, pièces, tarifs et délais réels | 1 mois | Besoins validés |
| 2. Conception | Écrans, base de données, règles de sécurité | 1 mois | Maquettes et schéma |
| 3. Développement | Application web citoyens et agents | 3 mois | Prototype complet |
| 4. Tests | Essais avec des agents et des citoyens, audit | 1 mois | Version corrigée |
| 5. Pilote | Une commune, en parallèle du guichet | 3 mois | Mesure des délais |
| 6. Contrat | Présentation à l'État, marché public | selon la procédure | Contrat signé |
| 7. Déploiement | Autres communes, formation, assistance | 12 à 18 mois | Généralisation |

# 4. Plan business

## Point de vue entrepreneurial

- **Client** : l'État (ministère de tutelle, ville, communes), qui achète la solution.
- **Utilisateurs** : les citoyens et les agents de l'état civil et de la population.
- **Valeur pour l'État** : moins de files d'attente, traçabilité des dossiers et des paiements, statistiques par service.
- **Valeur pour le citoyen** : moins de déplacements, des délais et des pièces connus.
- **Concurrence** : la procédure sur papier et d'éventuels prestataires informatiques.
- **Ventes** : démonstration, pilote mesuré, puis réponse à l'appel d'offres.

## Modèle de revenus (hypothèses)

Licence de 8 000 $ par commune, mise en place de 1 500 $ par commune, maintenance de 2 400 $ par commune et par an. Les tarifs payés par les citoyens reviennent à la commune.

## Point de vue économique : prévision sur trois ans

Hypothèse : 1 commune la première année, 8 la deuxième, 24 la troisième.

| | Année 1 | Année 2 | Année 3 |
|---|---:|---:|---:|
| Communes équipées | 1 | 8 | 24 |
| Licences | 8 000 | 56 000 | 128 000 |
| Mise en place | 1 500 | 10 500 | 24 000 |
| Maintenance | 2 400 | 19 200 | 57 600 |
| **Recettes** | **11 900** | **85 700** | **209 600** |
| Charges (salaires, hébergement, déplacements ; investissement inclus en année 1) | 30 000 | 75 000 | 150 000 |
| **Résultat** | **-18 100** | **10 700** | **59 600** |
| Résultat cumulé | -18 100 | -7 400 | 52 200 |

Le résultat devient positif la deuxième année et le cumul la troisième. Impôts et frais financiers ne sont pas comptés.

## Risques

| Risque | Parade |
|---|---|
| Retard ou refus du marché public | Pilote peu coûteux, autres communes prospectées |
| Coupures de courant et de réseau | Pages légères, hébergement secouru, guichet maintenu |
| Citoyens sans téléphone adapté | Assistance au guichet |
| Fraude sur les documents | Validation par un agent, code de vérification, historique |
| Fuite de données personnelles | HTTPS, accès restreint, audit, sauvegardes chiffrées |

# 5. Implémentation sur un site web

## Point de vue informatique

Application web en trois parties : les pages (navigateur), le serveur (API) et la base de données.

## Point de vue programmation

| Élément | Choix |
|---|---|
| Pages | HTML, CSS, JavaScript |
| Serveur | Node.js, sans bibliothèque externe |
| Base de données | SQLite |
| PDF | Généré par le serveur |
| Sécurité | Mots de passe et sessions chiffrés (empreintes), contrôle du type des fichiers, essais de connexion limités |

## Point de vue générique

Les documents, champs, pièces, tarifs et délais sont décrits dans un seul fichier (`serveur/documents.js`). Le nom de la commune est un réglage. La solution peut donc servir à d'autres communes et à d'autres documents. Un nouveau service demande aussi une modification du schéma de la base.

## Ce que le prototype fait et ne fait pas encore

| Fait | À faire avant la mise en service |
|---|---|
| Demande, pièces, suivi | Notification par SMS |
| Traitement par les deux services | Gestion des comptes par un administrateur |
| Paiement **simulé** | Branchement d'un opérateur de paiement mobile |
| PDF avec mention **SPÉCIMEN** et code de vérification | Signature électronique reconnue |
| Exécution sur un ordinateur | Hébergement HTTPS, sauvegardes, audit |

# 6. La base de données

Le script complet est dans `base-de-donnees/schema.sql`.

| Table | Contenu | Relation |
|---|---|---|
| `agents` | Comptes et service de chaque agent | |
| `sessions` | Connexions ouvertes | appartient à un agent |
| `demandes` | Dossiers, statut, date limite, paiement, document validé | table centrale |
| `pieces` | Justificatifs envoyés | plusieurs par demande |
| `paiements` | Montant, opérateur, transaction | au plus un par demande |
| `historique` | Chaque changement, daté, avec son auteur | plusieurs par demande |
