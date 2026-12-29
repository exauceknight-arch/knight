"use strict";
const vue = document.getElementById("vue");
// Échappe tout texte avant affichage, contre les failles XSS (vol de session).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const jour = (ms) => new Date(ms).toLocaleDateString("fr-FR");
const form = (id) => Object.fromEntries(new FormData(document.getElementById(id)));
let cat;
// Accès à la demande en cours : { ref, telephone }, gardé d'une page à l'autre.
let acces = JSON.parse(sessionStorage.getItem("acces") || "null");

async function api(chemin, data) {
  const r = await fetch(chemin, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  if (r.ok && r.headers.get("content-type").startsWith("application/pdf")) return r.blob();
  const j = await r.json();
  if (!r.ok) throw new Error(j.erreur);
  return j;
}
// Exécute une action et affiche l'erreur éventuelle sous le formulaire.
function envoyer(id, action) {
  document.getElementById(id).onsubmit = async (e) => {
    e.preventDefault();
    const zone = e.target.querySelector(".erreur"), bouton = e.target.querySelector("button");
    zone.textContent = ""; bouton.disabled = true;
    try { await action(); } catch (ex) { zone.textContent = ex.message; }
    bouton.disabled = false;
  };
}
const champ = (c) => `<label>${esc(c.label)}${c.requis ? " *" : ""}${c.choix
  ? `<select name="${c.id}" ${c.requis ? "required" : ""}><option value="">Choisir…</option>${c.choix.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`
  : `<input name="${c.id}" type="${c.type || "text"}" ${c.requis ? "required" : ""}>`}</label>`;
const base64 = (f) => new Promise((ok, ko) => { const l = new FileReader(); l.onload = () => ok(l.result.split(",")[1]); l.onerror = ko; l.readAsDataURL(f); });

// Le lien « Mon compte » / « Créer un compte » dans le menu, selon la connexion.
async function compte() {
  const zone = document.getElementById("compte");
  if (!zone) return; // le lien compte/connexion n'apparaît qu'à l'accueil
  try {
    const { citoyen } = await api("/api/compte/moi");
    zone.innerHTML = `<a href="mon-compte.html">${esc(citoyen.nom.split(" ")[0])}</a>`;
  } catch { zone.innerHTML = `<a href="connexion.html">Se connecter</a><a href="inscription.html">Créer un compte</a>`; }
}

// La cloche de notification : un document est prêt ou vous a été transféré.
async function cloche() {
  const zone = document.getElementById("cloche");
  if (!zone) return;
  let n = 0;
  try { ({ nonLues: n } = await api("/api/compte/notifications")); } catch { zone.hidden = true; return; }
  zone.hidden = false;
  zone.innerHTML = `<a href="mon-compte.html" aria-label="Notifications" class="cloche${n ? " cloche-active" : ""}">
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
    ${n ? `<span class="pastille">${n > 9 ? "9+" : n}</span>` : ""}</a>`;
}

function inscription() {
  vue.innerHTML = `<h1>Créer un compte</h1>
    <p class="muted">Facultatif : une demande reste possible sans compte, avec votre numéro de suivi et votre téléphone.
      Un compte retrouve vos demandes automatiquement.</p>
    <form id="f" class="carte"><label>Nom complet <input name="nom" required></label>
      <label>E-mail <input name="email" type="email" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <label>Téléphone <input name="telephone" type="tel" required></label>
      <label>Mot de passe (8 caractères au minimum) <input name="motDePasse" type="password" required minlength="8" autocomplete="new-password" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <p class="erreur"></p><button>Créer mon compte</button></form>
    <p>Déjà un compte ? <a href="connexion.html">Se connecter</a></p>`;
  envoyer("f", async () => { await api("/api/compte/inscription", form("f")); location.href = "mon-compte.html"; });
}

function connexionCompte() {
  vue.innerHTML = `<h1>Se connecter</h1>
    <form id="f" class="carte"><label>E-mail <input name="email" type="email" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <label>Mot de passe <input name="motDePasse" type="password" required autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <p class="erreur"></p><button>Se connecter</button></form>
    <p>Pas encore de compte ? <a href="inscription.html">En créer un</a></p>`;
  envoyer("f", async () => { await api("/api/compte/connexion", form("f")); location.href = "mon-compte.html"; });
}

async function monCompte() {
  let r;
  try { r = await api("/api/compte/moi"); } catch { return location.href = "connexion.html"; }
  const { demandes } = await api("/api/compte/demandes");
  vue.innerHTML = `<h1>Mon compte</h1>
    <div class="carte"><p><strong>${esc(r.citoyen.nom)}</strong><br>${esc(r.citoyen.email)}<br>${esc(r.citoyen.telephone)}</p>
      <button id="deco" class="bouton" type="button">Se déconnecter</button></div>
    <h2>Mes demandes</h2>
    ${demandes.length ? demandes.map((d) => `<div class="carte"><strong>${esc(d.ref)}</strong> — ${esc(cat.documents[d.document].titre)}
        <span class="statut ${d.statut}">${esc(cat.statuts[d.statut])}</span>${!d.vu_citoyen ? ' <span class="pastille">Nouveau</span>' : ""}</div>`).join("")
      : `<div class="carte"><p>Aucune demande pour l'instant.</p><p><a class="bouton" href="index.html#services">Faire une demande</a></p></div>`}`;
  document.getElementById("deco").onclick = async () => { await api("/api/compte/deconnexion", {}); location.href = "index.html"; };
  if (demandes.some((d) => !d.vu_citoyen)) { await api("/api/compte/notifications/vues", {}); cloche(); }
}

function accueil() {
  vue.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><filter id="vent" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.008 0.03" numOctaves="2" seed="4"><animate attributeName="baseFrequency" dur="7s" values="0.008 0.03;0.014 0.045;0.008 0.03" repeatCount="indefinite"/></feTurbulence><feDisplacementMap in="SourceGraphic" scale="16" xChannelSelector="R" yChannelSelector="G"/></filter></svg><section class="une"><h1>Vos documents sans vous déplacer</h1>
    <p>Demandez, suivez, payez et recevez votre document en PDF.</p>
    <a class="bouton" href="#services">Faire une demande</a></section>
    <h2>Ce que nous faisons</h2>
    <div class="carte"><p><strong>Administration commune</strong> permet au citoyen de demander un document à sa commune
      sans s'y rendre. Le service de l'état civil traite les attestations de naissance et les actes de décès.
      Le service de la population traite les attestations de bonne vie et mœurs.</p>
    <p>La commune signale si le document est <strong>prêt</strong> ou <strong>à compléter</strong>. Vous connaissez le délai,
      le service responsable et les pièces à fournir. Le paiement se fait en ligne et le document est reçu en PDF.</p></div>
    <h2>Comment ça marche</h2>
    <ol class="etapes"><li>Demande en ligne</li><li>Traitement par la commune</li><li>Paiement</li><li>Document en PDF</li></ol>
    <h2 id="services">Nos services en ligne</h2><div class="grille">${Object.entries(cat.documents).map(([id, d]) => `<div class="carte">
      <h3>${esc(d.titre)}</h3><p>${esc(cat.services[d.service].titre)}<br>$${d.tarif} · ${d.delai[0]} à ${d.delai[1]} jours ouvrables</p>
      <a class="bouton" href="${id}.html">Demander</a></div>`).join("")}</div>`;
  vue.querySelector(".une .bouton").onclick = (e) => { e.preventDefault(); document.getElementById("services").scrollIntoView({ behavior: "smooth" }); };
}

// Page de remerciement, affichée sur la page de la demande après l'envoi.
function merci(d) {
  vue.innerHTML = `<div class="carte merci"><h1>Merci, votre demande est envoyée</h1>
    <p>${esc(cat.documents[d.document].titre)}</p>
    <p>Votre numéro de suivi : <strong>${esc(d.ref)}</strong><br>Notez-le, il sert à suivre votre demande.</p>
    <p>Réponse attendue au plus tard le ${jour(d.date_limite)}.</p>
    <p><a class="bouton" href="suivi.html">Suivre ma demande et envoyer mes pièces</a></p></div>`;
  scrollTo(0, 0);
}

function demande(choix) {
  const d = cat.documents[choix];
  vue.innerHTML = `<h1>${esc(d.titre)}</h1>
    <p>$${d.tarif} · réponse sous ${d.delai[0]} à ${d.delai[1]} jours ouvrables</p>
    ${d ? `<div class="carte"><p class="info">Traité par le ${esc(cat.services[d.service].titre.toLowerCase())}.
      Remplissez le formulaire ci-dessous ; la commune vous recontactera si une pièce complémentaire est nécessaire.</p>
      <form id="infos">${d.champs.filter((c) => !c.agent).map(champ).join("")}</form>
      <form id="f"><label>Votre nom complet * <input name="nom" required></label>
        <label>Votre téléphone * <input name="telephone" type="tel" required></label>
        <p class="erreur"></p><button>Envoyer la demande</button></form></div>
      <h2>Aperçu du document</h2><div id="apercu" class="feuille"></div>` : ""}`;
  if (d) {
    const dessiner = () => { document.getElementById("apercu").innerHTML = apercu(choix, form("infos")); };
    document.getElementById("infos").oninput = dessiner;
    dessiner();
  }
  if (d) envoyer("f", async () => {
    if (!document.getElementById("infos").reportValidity()) return;
    const f = form("f");
    const r = await api("/api/demandes", { document: choix, ...f, informations: form("infos") });
    acces = { ref: r.ref, telephone: f.telephone };
    sessionStorage.setItem("acces", JSON.stringify(acces)); // repris sur la page de suivi
    merci(r);
  });
}

// Aperçu rempli pendant la saisie. Le document final est le PDF validé par la commune.
function apercu(choix, saisie) {
  const d = cat.documents[choix], vide = "……………";
  const i = Object.fromEntries(d.champs.map((c) => [c.id, saisie[c.id] || (c.agent ? "(complété par la commune)" : vide)]));
  i.pere = saisie.pere; i.numero = saisie.numero; // facultatifs : pointillés gérés par le modèle
  let titre = d.titre, paragraphes;
  if (choix === "deces") {
    paragraphes = d.champs.map((c) => `${c.label} : ${c.type === "date" && saisie[c.id] ? saisie[c.id].split("-").reverse().join("/") : i[c.id]}`);
  } else {
    // Tant que la date n'est pas saisie, elle reste en pointillés.
    i.date_naissance = saisie.date_naissance || "2000-01-01";
    let texte = (choix === "naissance" ? attestationNaissance : certificatBonneVie)(i, { commune: cat.commune });
    if (!saisie.date_naissance) texte = texte.replace(dateEnToutesLettres("2000-01-01"), `le ${vide}`).replace("le 01/01/2000", `le ${vide}`);
    if (choix === "bonne-vie") titre = "Certificat de bonne conduite, vie et mœurs et de civisme";
    paragraphes = texte.split("\n");
  }
  return page(titre, cat.commune, cat.services[d.service].titre, paragraphes);
}

// Une page A4 du document, pour l'aperçu et pour l'affichage après un scan.
function page(titre, commune, service, paragraphes, pied = "") {
  return `<div class="ville"><small>République Démocratique du Congo</small>VILLE<br>DE KINSHASA</div>
    <p><strong>${esc(commune)}<br>${esc(service)}</strong></p>
    <h3>${esc(titre)}</h3>${paragraphes.map((p) => `<p>${esc(p)}</p>`).join("")}
    <div class="bas">${pied}<p class="signature">Signature et sceau de la commune</p></div><span class="specimen">SPÉCIMEN</span>`;
}

async function suivi() {
  vue.innerHTML = `<h1>Suivre ma demande</h1>
    <form id="f" class="carte"><label>Numéro de suivi <input name="ref" required value="${esc(acces?.ref)}" placeholder="AC-…"></label>
      <label>Téléphone <input name="telephone" type="tel" required value="${esc(acces?.telephone)}"></label>
      <p class="erreur"></p><button>Voir</button></form><div id="resultat"></div>`;
  envoyer("f", async () => { const f = form("f"); montrer(await api("/api/suivi", f)); acces = f; sessionStorage.setItem("acces", JSON.stringify(f)); });
  if (acces) montrer(await api("/api/suivi", acces));
}

function montrer(d) {
  const doc = cat.documents[d.document], ouvert = ["recue", "en_cours", "a_completer"].includes(d.statut);
  const dernier = [...d.historique].reverse().find((h) => h.message);
  document.getElementById("resultat").innerHTML = `<div class="carte">
    <h2>${esc(doc.titre)} <span class="statut ${d.statut}">${esc(cat.statuts[d.statut])}</span></h2>
    <p>Numéro de suivi : <strong>${esc(d.ref)}</strong> — notez-le.<br>
      Dossier au ${esc(cat.services[d.service].titre.toLowerCase())}, responsable : ${esc(cat.services[d.service].responsable)}.<br>
      ${ouvert ? `Réponse attendue au plus tard le ${jour(d.date_limite)}${d.date_limite < Date.now() ? ' <span class="statut retard">en retard</span>' : ""}.` : ""}</p>
    ${dernier ? `<p class="info">${esc(dernier.message)}</p>` : ""}
    ${ouvert ? `<form id="piece"><label>Envoyer une pièce (PDF, JPEG ou PNG, 5 Mo maximum) — ${d.pieces} envoyée(s)
      <input type="file" name="fichier" accept=".pdf,.jpg,.jpeg,.png" required></label><p class="erreur"></p><button>Envoyer</button></form>` : ""}
    ${d.statut === "prete" && !d.paye ? `<form id="payer"><p>Votre document est prêt. Montant : <strong>$${doc.tarif}</strong></p>
      <p class="info">Démonstration : aucun argent n'est débité.</p>
      <label>Moyen de paiement <select name="operateur">${cat.operateurs.map((o) => `<option>${esc(o)}</option>`).join("")}</select></label>
      <p class="erreur"></p><button>Payer</button></form>` : ""}
    ${d.paye ? `<form id="pdf"><p class="erreur"></p><button>Télécharger le PDF</button></form>` : ""}
    <h3>Historique</h3><ul>${d.historique.map((h) => `<li>${jour(h.date)} — ${esc(cat.statuts[h.statut])}${h.message ? ` : ${esc(h.message)}` : ""}</li>`).join("")}</ul></div>`;

  if (document.getElementById("piece")) envoyer("piece", async () => {
    const f = document.querySelector("[name=fichier]").files[0];
    if (f.size > 5 * 1024 * 1024) throw new Error("Fichier trop volumineux (5 Mo maximum)");
    montrer(await api("/api/pieces", { ...acces, nom: f.name, contenu: await base64(f) }));
  });
  if (document.getElementById("payer")) envoyer("payer", async () => montrer(await api("/api/paiement", { ...acces, ...form("payer") })));
  if (document.getElementById("pdf")) envoyer("pdf", async () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(await api("/api/pdf", acces));
    a.download = `${d.document}-${d.ref}.pdf`;
    a.click();
    montrer(await api("/api/suivi", acces));
  });
}

// Page ouverte par le QR code (#verifier/CODE) ou par la saisie du code.
function verifier(code = "") {
  vue.innerHTML = `<div class="non-imprime"><h1>Vérifier un document</h1><form id="f" class="carte">
    <label>Code imprimé sur le PDF <input name="code" required value="${esc(code)}"></label><p class="erreur"></p><button>Vérifier</button></form></div><div id="r"></div>`;
  const chercher = async () => {
    const zone = document.getElementById("r");
    zone.innerHTML = "";
    const d = await api("/api/verifier", form("f"));
    zone.innerHTML = `<p class="info non-imprime">✔ Ce document est enregistré dans la base de la démonstration. Comparez-le avec la feuille présentée.</p>
      <div class="feuille">${page(d.titre, d.commune, d.service, d.paragraphes,
        `<p>Fait le ${jour(d.date)}<br><strong>${esc(d.responsable)}</strong><br>Référence : ${esc(d.ref)}<br>Code : ${esc(d.code)}</p>`)}</div>`;
  };
  envoyer("f", chercher);
  if (code) chercher().catch((e) => { document.querySelector("#f .erreur").textContent = e.message; });
}

// Chaque page HTML indique ce qu'elle affiche (data-page).
function afficher() {
  const page = document.body.dataset.page;
  compte();
  cloche();
  if (page === "suivi") suivi();
  else if (page === "verifier") verifier(new URLSearchParams(location.search).get("code") || "");
  else if (page === "inscription") inscription();
  else if (page === "connexion") connexionCompte();
  else if (page === "mon-compte") monCompte();
  else if (Object.hasOwn(cat.documents, page)) demande(page);
  else accueil();
}
api("/api/catalogue").then((c) => { cat = c; document.getElementById("commune").textContent = c.commune; afficher(); });
