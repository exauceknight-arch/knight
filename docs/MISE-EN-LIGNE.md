# Mise en ligne : site, Android, iPhone

Tout repose sur **un serveur en ligne** (`server/`). Le site, l'application Android et l'iPhone utilisent ce même serveur.

```
            ┌───────────── site web (navigateur, ordinateur ou téléphone)
serveur ────┼───────────── application Android (APK)
(HTTPS)     ├───────────── iPhone : site « ajouté à l'écran d'accueil »
            └───────────── espace agents : https://votre-adresse/agent/
```

## 1. Héberger le serveur (le site)

Il faut un hébergeur qui fait tourner Node.js 22 (ou Docker), avec un **disque permanent** pour la base de données, et une adresse en **HTTPS**.

| Option | Pour qui | Remarques |
|---|---|---|
| Petit serveur virtuel (VPS) | Le plus économique à long terme | Hetzner, OVH, DigitalOcean… Installer Docker, puis Caddy ou Nginx pour le HTTPS |
| Render, Railway, Fly.io | Le plus simple : on relie le dépôt GitHub | Choisir une formule avec disque permanent. Sans disque, la base est effacée à chaque redémarrage |

Avec Docker (sur un VPS) :

```bash
docker build -t mes-documents .
docker run -d --restart=always -p 3000:3000 -v mdc-data:/data \
  -e SMS_PROVIDER=africastalking -e AT_USERNAME=… -e AT_API_KEY=… -e AT_SENDER_ID=… \
  --name mes-documents mes-documents
# Premier administrateur :
docker exec -it mes-documents node --disable-warning=ExperimentalWarning server/create-agent.js --admin --email … --nom "…"
```

Puis un nom de domaine (par exemple `mesdocuments.cd`) qui pointe vers le serveur, avec le HTTPS (Caddy le fait automatiquement).

Sauvegarde : copier régulièrement le volume `/data` (fichier `mdc.sqlite`).

## 2. Application Android (APK)

L'APK emballe l'application des citoyens et appelle le serveur.

- **Sans adresse de serveur**, l'APK est une **version de démonstration** : bandeau rouge, données fictives gardées sur le téléphone, rien n'est envoyé à la commune.
- **Avec l'adresse**, c'est la vraie application.

### Construire l'APK sur GitHub (sans rien installer)

1. Dans le dépôt GitHub : *Settings → Secrets and variables → Actions → Variables → New repository variable* : `SERVER_URL` = `https://votre-adresse` (laisser vide pour la démo).
2. Onglet *Actions* → *APK Android* → *Run workflow*.
3. À la fin, télécharger l'APK dans la section *Artifacts* de l'exécution.

### Construire l'APK sur un ordinateur

Il faut Node.js 22, Java 21 et le SDK Android (Android Studio l'installe).

```bash
cd mobile
npm ci
SERVER_URL=https://votre-adresse npm run apk
# → mobile/android/app/build/outputs/apk/debug/app-debug.apk
```

### Installer l'APK sur un téléphone

Envoyer le fichier sur le téléphone (WhatsApp, câble, e-mail), l'ouvrir, et autoriser l'installation depuis cette source quand Android le demande.

### Publier sur le Play Store

L'APK actuel est une version de test (« debug »). Pour le Play Store, il faut :
- un compte Google Play Console (frais d'inscription unique de 25 $) ;
- une clé de signature, à garder précieusement : sans elle, impossible de publier des mises à jour ;
- un fichier AAB signé : `./gradlew bundleRelease` avec la clé configurée ;
- une fiche (captures d'écran, description, politique de confidentialité, car l'application collecte un nom et un téléphone).

## 3. iPhone

Apple ne permet pas d'installer une application par simple fichier, comme un APK.

- **Tout de suite, sans frais** : une fois le site en ligne, ouvrir l'adresse dans **Safari**, appuyer sur *Partager* puis *Sur l'écran d'accueil*. L'icône apparaît et le site s'ouvre en plein écran comme une application.
- **Vraie application sur l'App Store** : il faut un **Mac** avec Xcode et un compte **Apple Developer** (99 $ par an). Le même projet Capacitor peut produire la version iPhone (`npx cap add ios` sur le Mac), puis la diffuser par TestFlight ou l'App Store après la validation d'Apple.
