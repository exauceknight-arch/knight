#!/usr/bin/env bash
# Copie l'application des citoyens dans www/ pour l'application Android.
#   SERVER_URL=https://mon-serveur.cd npm run www   → version réelle, branchée sur ce serveur
#   npm run www                                     → version de démonstration (données fictives)
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(cd .. && pwd)"
rm -rf www && mkdir www
cp -r "$ROOT/app/." www/
rm -f www/sw.js www/manifest.webmanifest
# Dans l'application, les fichiers sont déjà sur le téléphone : pas de service worker.
sed -i 's|"serviceWorker" in navigator|false|' www/app.js
sed -i '/rel="manifest"/d' www/index.html

SERVER_URL="${SERVER_URL:-}"
SERVER_URL="${SERVER_URL%/}"
if [ -n "$SERVER_URL" ]; then
  case "$SERVER_URL" in https://*) ;; *) echo "SERVER_URL doit commencer par https://" >&2; exit 1 ;; esac
  printf 'window.MDC_API_BASE = %s;\n' "\"$SERVER_URL\"" > www/config.js
  echo "Version réelle : serveur $SERVER_URL"
else
  cp "$ROOT/demo/demo-api.js" www/demo-api.js
  sed -i 's|<script src="data.js"></script>|<script src="data.js"></script>\n  <script src="demo-api.js"></script>|' www/index.html
  cat > www/config.js <<'JS'
window.MDC_API_BASE = "";
// Version de démonstration : bandeau d'avertissement.
document.addEventListener("DOMContentLoaded", () => {
  const b = document.createElement("div");
  b.textContent = "Version de démonstration : données fictives, aucune demande n'est transmise à la commune.";
  b.style.cssText = "background:#ce1021;color:#fff;font-size:13px;padding:6px 12px;text-align:center";
  document.body.prepend(b);
});
JS
  echo "Version de démonstration (aucun SERVER_URL)"
fi
