---
title: "Administration commune : plan de travail et budget estimatif"
lang: fr
---

Montants indicatifs en dollars américains, fondés sur des hypothèses et non sur des devis : à vérifier auprès de fournisseurs.

# Problèmes visés

- Déplacements répétés à la commune pour une attestation de naissance, un acte de décès ou une attestation de bonne vie et mœurs
- Délai inconnu, sans date annoncée
- Pièces manquantes découvertes seulement au guichet
- Paiement d'un document qui n'est pas encore prêt

# Solution technique

- Demande en ligne et liste des pièces à fournir, par document
- Suivi par numéro de dossier ; statut **prêt** ou **à compléter**
- Paiement en ligne seulement quand le document est prêt
- Document reçu en PDF, avec code de vérification et QR code
- Services séparés : l'état civil (naissance, décès) ne voit pas les dossiers de la population (bonne vie et mœurs)
- Comptes administrateurs pour l'équipe, avec un compte principal qui gère les autres

# Plan de travail (12 mois)

| Activité | Période |
|---|---|
| Enquête à la commune : pièces, tarifs et délais réels | Mois 1-2 |
| Conception : écrans, base de données, règles de sécurité | Mois 2-3 |
| Développement du prototype (les trois documents) | Mois 3-6 |
| Tests avec des agents et des citoyens, audit de sécurité | Mois 6-7 |
| Pilote dans une commune, en parallèle du guichet | Mois 7-10 |
| Bilan : délais mesurés, dossiers abandonnés, retours ; extension | Mois 10-12 |

# Budget estimatif du pilote (une commune)

| Poste | Montant |
|---|---:|
| Enquête de terrain | 1 000 $ |
| Conseil juridique et autorisations | 1 000 $ |
| Développement du prototype (web) | 7 000 $ |
| Matériel : ordinateurs, imprimante, onduleur, énergie solaire | 3 500 $ |
| Hébergement, nom de domaine et SMS (12 mois) | 1 500 $ |
| Formation et sensibilisation des agents | 1 500 $ |
| Équipe d'appui sur le terrain | 3 000 $ |
| Réserve pour imprévus (10 %) | 1 400 $ |
| **Total** | **19 900 $** |

# Comment vendre le produit

- **Client principal** : la commune ou la ville, par marché public
- **Arguments** : dossiers protégés contre la perte et la falsification, recettes suivies, meilleur service au citoyen
- **Modèle** : installation payante, puis abonnement de maintenance ; les frais payés par les citoyens restent officiellement ceux déjà autorisés
- **Financement du pilote** : fonds propres, ONG ou partenaires au développement, concours de start-up (TP présenté dans ce cadre)
- **Démarche** : démonstration, pilote mesuré, puis réponse à l'appel d'offres

# Risques et réponses

| Risque | Réponse |
|---|---|
| Coupures de courant et d'internet | Énergie solaire, onduleur, mode hors ligne côté guichet |
| Départ d'un agent formé | Former plusieurs agents dès le départ |
| Retard des marchés publics | Trésorerie prévue, accord écrit avec la commune pilote |
| Fraude sur les documents | Validation par un agent, code de vérification, QR code, historique |
| Fuite de données personnelles | Mots de passe chiffrés, accès par service, sauvegardes, audit |

Le détail du projet (problème, parcours, exigences, prévisions sur trois ans) est dans `CAHIER_DES_CHARGES.md`.
