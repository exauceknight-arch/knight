# Mes Documents Communaux — Kinshasa

Site et application (PWA installable, utilisable hors ligne) pour aider les citoyens à :

- savoir quels documents la commune délivre (état civil, attestations) et lesquels relèvent d'un autre service ;
- savoir où les demander et quelles pièces apporter ;
- préparer une demande et la suivre grâce à un numéro de suivi.

La proposition complète (fonctionnalités, architecture, étapes) se trouve dans [`docs/PROPOSITION.md`](docs/PROPOSITION.md).

## Lancer en local

```bash
cd app
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Sur un téléphone, ouvrez le site puis choisissez « Installer l'app » ou « Ajouter à l'écran d'accueil ».

## Structure

| Fichier | Rôle |
|---|---|
| `app/index.html` | Page unique de l'application |
| `app/app.js` | Navigation, recherche, formulaire de demande, suivi |
| `app/data.js` | Catalogue des documents et liste des 24 communes (à modifier ici) |
| `app/styles.css` | Styles (mobile d'abord) |
| `app/sw.js`, `app/manifest.webmanifest` | Installation et mode hors ligne |

> Prototype : les demandes sont enregistrées sur l'appareil (localStorage). La V2 les enverra à un serveur pour que les agents de la commune puissent les traiter.
