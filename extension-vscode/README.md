# Knight Chat

Un assistant de code façon ChatGPT dans la barre latérale de VS Code.

## Installation

1. Téléchargez le fichier `knight-chat-0.2.0.vsix`.
2. Dans VS Code, ouvrez les Extensions (`Ctrl+Maj+X`), menu `…`, **Installer à partir d'un VSIX…**
3. Cliquez sur l'icône Knight Chat à gauche.

## Choisir le modèle

**OpenAI (payant)** : créez une clé sur platform.openai.com, puis `Ctrl+Maj+P` →
« Knight Chat : Enregistrer la clé API ». L'abonnement ChatGPT ne comprend pas l'accès à l'API.

**Ollama (gratuit, sur votre ordinateur)** : installez Ollama, téléchargez un modèle
(`ollama pull qwen2.5-coder`), puis dans les réglages :

- `knightChat.baseUrl` : `http://localhost:11434/v1`
- `knightChat.model` : `qwen2.5-coder`

Aucune clé n'est nécessaire. Si vous en aviez enregistré une, supprimez-la.

## Créer un site étape par étape

1. Ouvrez un dossier (**Fichier → Ouvrir le dossier**).
2. Dans le panneau **Créer un site**, choisissez le type de projet et donnez des précisions.
3. Envoyez l'image de votre maquette.
4. Codez l'en-tête, puis le corps, puis le pied de page, en listant les éléments voulus.
5. Vérifiez l'aperçu ; relancez la même partie avec des précisions pour la corriger (`Ctrl+Z` pour annuler).

Le site est écrit dans `mon-site/index.html`. Ajoutez ensuite vous-même les liens, les pages et les images.

Avec Ollama, une maquette demande un modèle qui lit les images : réglez `knightChat.visionModel`
sur `gemma3:4b` (environ 3 Go) ou `qwen2.5vl:7b` (environ 6 Go, ordinateur de 16 Go ou plus).

## Discussion

- Posez une question dans le panneau ; cochez « Joindre le fichier ouvert » pour l'inclure.
- Sélectionnez du code, clic droit → **Expliquer** ou **Corriger**.
- **Copier** ou **Insérer dans le fichier** sous chaque bloc de code (l'insertion remplace la sélection).

Le code joint est envoyé au serveur indiqué dans `knightChat.baseUrl`.

## Reconstruire le fichier

    npm test
    npx @vscode/vsce package
