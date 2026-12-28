# Leopard Express — clients, livreurs et administration

PHP 8.1+ (PDO SQLite, mbstring) et Bootstrap 5, inclus dans le dossier : rien d'autre à installer.

```bash
php bin/demo.php                      # crée les comptes de démonstration et affiche leurs mots de passe
php -S localhost:8000 -t public       # puis ouvrir http://localhost:8000
```

Avec XAMPP ou WAMP : faire pointer le site sur le dossier `public/` (jamais sur le dossier parent, qui contient la base).
`LEOPARD_TEL=+243…` affiche les boutons Appeler et WhatsApp.

## Qui voit quoi

| Rôle | Espace |
|---|---|
| Client (inscription libre) | Accueil, commande, suivi, service client, profil |
| Livreur | Ses missions seulement |
| Réceptionniste | Administration : commandes, affectations, réclamations, annonces |
| DG, informaticien, administrateur | Idem, plus les comptes et les tarifs |

Les comptes du personnel et des livreurs sont créés dans l'espace administrateur.

## Montrer l'application avec GitHub Codespaces

GitHub Pages n'exécute pas le PHP. Sur la page du dépôt, choisir cette branche, puis **Code → Codespaces → Create codespace**.
Le serveur démarre tout seul et les mots de passe de démonstration s'affichent dans le terminal. Dans l'onglet **Ports**,
passer le port 8000 en **Public** et copier son adresse. Le lien ne fonctionne que tant que le Codespace est allumé.
N'y saisir que des données d'essai.

## Fait

Inscription et connexion, commande en trois parties avec récapitulatif, calcul du tarif, numéro de suivi, les neuf statuts,
notifications dans l'application, historique et filtres, « commander à nouveau », adresses favorites, réclamations,
annonces, espace personnel (confirmation, affectation d'un livreur, statuts, encaissement, tarifs).

## Pas encore fait

Code OTP par SMS, mot de passe oublié, notifications push, mobile money et carte, GPS et carte, photos, reçus,
profils professionnels et abonnements, modification du profil, suppression du compte, applications Android et iOS.

## À confirmer avec l'entreprise

Règle qui détermine la zone (A à E), suppléments express et urgent (à 0 pour l'instant), numéro du service client.
