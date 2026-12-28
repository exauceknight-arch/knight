// Fabrique le dossier en-ligne/ (hébergement de pages fixes) à partir de l'application.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const racine = path.join(__dirname, "..");
const lire = (f) => fs.readFileSync(path.join(racine, f), "utf8");
const ecrire = (f, s) => fs.writeFileSync(path.join(racine, "en-ligne", f), s);
function remplacer(s, ancien, nouveau) {
  if (!s.includes(ancien)) throw new Error(`Texte introuvable : ${ancien}`);
  return s.split(ancien).join(nouveau);
}
fs.mkdirSync(path.join(racine, "en-ligne"), { recursive: true });

for (const f of ["serveur/documents.js", "serveur/modeles.js", "outils/faux-serveur.js", "site/drapeau.svg", "site/manifest.webmanifest", "site/sw.js", "site/installer.js", "site/armoiries.js", "site/securite.js", "site/comptes.js"]) ecrire(path.basename(f), lire(f));
for (const f of ["site/icone-192.png", "site/icone-512.png"]) fs.writeFileSync(path.join(racine, "en-ligne", path.basename(f)), fs.readFileSync(path.join(racine, f)));
ecrire("style.css", remplacer(lire("site/style.css"), "url(/drapeau.svg)", "url(drapeau.svg)"));

const NOTE = '<p>Version en ligne : les données restent dans votre navigateur. Utilisez des noms fictifs. </p>';
// Numéro de version ajouté aux fichiers, pour que les navigateurs ne gardent pas l'ancien.
const V = Date.now().toString(36);
const script = (x) => `<script src="${x}?v=${V}"></script>`;
for (const page of ["index", "naissance", "deces", "bonne-vie", "suivi", "verifier", "agent", "securite", "inscription", "connexion", "mon-compte", "comptes"]) {
  let s = lire(`site/${page}.html`);
  s = s.replace(/ *<img src="armoiries\.jpg"[^\n]*\n/, "");
  s = remplacer(s, '<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta name="robots" content="noindex, nofollow">');
  s = remplacer(s, 'href="style.css"', `href="style.css?v=${V}"`);
  s = remplacer(s, '<span id="installer" hidden>', `${NOTE}<span id="installer" hidden>`);
  s = s.replace('<strong id="commune">Administration commune</strong>', '<strong id="commune">Commune de démonstration</strong>');
let fichiers, motif;
  if (page === "securite") { fichiers = ["documents.js", "faux-serveur.js", "securite.js"]; motif = /  <script src="securite\.js"><\/script>/; }
  else if (page === "comptes") { fichiers = ["documents.js", "faux-serveur.js", "comptes.js"]; motif = /  <script src="documents\.js"><\/script>\n  <script src="comptes\.js"><\/script>/; }
  else { fichiers = ["documents.js", "modeles.js", "faux-serveur.js", page === "agent" ? "agent.js" : "citoyen.js"]; motif = /  <script src="modeles\.js"><\/script>\n  <script src="citoyen\.js"><\/script>|  <script src="agent\.js"><\/script>/; }
  s = remplacer(s, motif.exec(s)[0], "  " + fichiers.map(script).join("\n  "));
  ecrire(`${page}.html`, s);
}

// Sans serveur, pas de fichier PDF : le document s'ouvre en page A4 à imprimer.
let c = lire("site/citoyen.js");
const debut = c.indexOf('  if (document.getElementById("pdf")) envoyer');
const fin = c.indexOf("\n}\n", debut);
c = c.slice(0, debut) + '  if (document.getElementById("pdf")) envoyer("pdf", async () => { location.href = `verifier.html?code=${d.code}`; });' + c.slice(fin);
c = remplacer(c, "<button>Télécharger le PDF</button>", "<button>Voir et imprimer le document</button>");
c = remplacer(c, "de la démonstration. Comparez-le avec la feuille présentée.</p>", 'de ce navigateur. <button type="button" onclick="print()">Imprimer / enregistrer en PDF</button></p>');
c = remplacer(c, "<p>Demandez, suivez, payez et recevez votre document en PDF.</p>", "<p>Demandez, suivez, payez et recevez votre document en PDF.</p>");
ecrire("citoyen.js", c);

let a = lire("site/agent.js");
a = remplacer(a, '`<li><a href="/api/agent/piece?id=${p.id}">${esc(p.nom)}</a></li>`', '`<li>${esc(p.nom)}</li>`');
a = remplacer(a,
  '<p><a class="bouton" href="/api/agent/pdf?ref=${esc(d.ref)}" target="_blank">Télécharger le document, pour le transférer au citoyen</a></p>',
  '<p class="muted">Version en ligne : demandez au citoyen d\'ouvrir « Vérifier un document » avec son code pour obtenir le document.</p>');
ecrire("agent.js", a);
console.log("en-ligne/ construit");
