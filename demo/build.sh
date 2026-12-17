#!/usr/bin/env bash
# Assemble la démo autonome dans demo/dist : l'app citoyens et l'espace agents réels,
# branchés sur demo-api.js (API simulée dans le navigateur) au lieu du serveur.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/demo/dist"
rm -rf "$OUT"
mkdir -p "$OUT"
cp -r "$ROOT/app" "$OUT/app"
cp -r "$ROOT/agent" "$OUT/agent"
cp "$ROOT/demo/index.html" "$ROOT/demo/demo-api.js" "$OUT/"

# App citoyens : API simulée après le catalogue, pas de service worker.
sed -i 's|<script src="data.js"></script>|<script src="data.js"></script>\n  <script src="../demo-api.js"></script>|' "$OUT/app/index.html"
sed -i 's|"serviceWorker" in navigator|false|' "$OUT/app/app.js"
rm "$OUT/app/sw.js"

# Espace agents : catalogue + API simulée, icône en chemin relatif.
sed -i 's|<script src="agent.js"></script>|<script src="../app/data.js"></script>\n  <script src="../demo-api.js"></script>\n  <script src="agent.js"></script>|' "$OUT/agent/index.html"
sed -i 's|href="/icons/icon.svg"|href="../app/icons/icon.svg"|' "$OUT/agent/index.html"

grep -q 'demo-api.js' "$OUT/app/index.html" && grep -q 'demo-api.js' "$OUT/agent/index.html"
echo "Démo prête : $OUT/index.html"
