# Proposition : site et application « Mes Documents Communaux » — Kinshasa / RDC

## 1. Le problème

Les citoyens ne savent pas toujours **quel document demander**, **à quelle commune** (résidence, lieu de naissance, de mariage ou de décès), **avec quelles pièces**, ni que certains documents **ne relèvent pas de la commune** (passeport, carte d'électeur, casier judiciaire, jugement supplétif). Résultat : des déplacements inutiles, de l'attente et des dossiers incomplets.

## 2. La solution

Un seul produit, disponible en deux formes :

- un **site web**, accessible depuis n'importe quel navigateur ;
- une **application mobile installable** (PWA sur Android et iPhone, puis publication sur le Play Store), qui fonctionne aussi **hors connexion** pour la consultation.

### Fonctionnalités pour le citoyen
| Fonction | V1 (prototype livré) | V2 |
|---|---|---|
| Catalogue des documents (état civil, attestations) | ✅ | |
| Recherche (avec redirection vers le bon service si ce n'est pas la commune) | ✅ | |
| Fiche par document : où aller, pièces à apporter, mises en garde | ✅ | Frais et délais réels par commune |
| Choix parmi les 24 communes de Kinshasa | ✅ | Autres villes de la RDC |
| Demande en ligne avec numéro de suivi | ✅ (stockage local) | Envoi réel au serveur |
| Suivi de la demande (envoyée → en traitement → prête) | ✅ (affichage) | Mise à jour par les agents, notification SMS |
| Rendez-vous au bureau de l'état civil | | ✅ |
| Paiement des frais (M-Pesa, Orange Money, Airtel Money) | | ✅ |
| Langues : français, lingala, swahili, kikongo, tshiluba | Français | ✅ |

### Fonctionnalités pour la commune (back-office, V2)
- Tableau de bord des demandes reçues, par document et par statut.
- Changement de statut, avec un SMS envoyé automatiquement au citoyen.
- Gestion de la liste des documents, des frais et des délais propres à chaque commune.
- Statistiques : volumes, délais moyens, documents les plus demandés.

## 3. Architecture proposée

```
 Citoyen (site / PWA / app Android)        Agent communal (back-office web)
              │                                        │
              └──────────────► API REST ◄──────────────┘
                                  │
              Base PostgreSQL (communes, documents, demandes, statuts)
                                  │
              Services : SMS (passerelle locale), Mobile Money, stockage des pièces
```

- **Front-end** : application web progressive (déjà en place dans `app/`), légère pour les connexions lentes.
- **Back-end** : API Node.js sans dépendance, avec une base SQLite (en place dans `server/`). Passer à PostgreSQL quand plusieurs serveurs seront nécessaires.
- **Mobile** : PWA d'abord, puis une application Android (Capacitor ou TWA) pour le Play Store.
- **Sécurité** : comptes agents avec rôles par commune, données personnelles chiffrées, journal des actions.

## 4. Étapes

1. **Prototype (fait)** : catalogue, fiches, demande, suivi, installation et mode hors ligne.
2. **Serveur et espace agents (fait)** : API, demandes réelles, traitement par commune, historique, statistiques, comptes agents, file de SMS.
3. **Validation terrain (2 à 4 semaines)** : confirmer avec 2 ou 3 communes pilotes les pièces exactes, les frais et les délais. Choisir et brancher la passerelle SMS, puis héberger le serveur en HTTPS.
4. **Étape suivante** : paiement Mobile Money, rendez-vous, langues nationales, extension aux autres villes.

## 5. Points d'attention

- La liste, les frais et les délais **varient d'une commune à l'autre** : l'application les présente comme indicatifs tant qu'une commune ne les a pas validés.
- L'application aide à préparer et suivre la démarche. **Elle ne délivre pas les actes** : la délivrance reste au bureau de l'état civil.
- Toute utilisation sous le nom ou le logo d'une commune ou de l'État demande un partenariat officiel.
