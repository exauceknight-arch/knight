"use strict";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const vue = document.getElementById("vue");
const commune = "Commune de démonstration";
let courant, choix, infos;

// Même accueil que l'application complète.
function accueil() {
  vue.innerHTML = `<section class="une"><h1>Vos documents sans vous déplacer</h1>
    <p>Demandez, suivez, payez et recevez votre document en PDF.</p>
    <a class="bouton" href="#demande">Faire une demande</a></section>
    <ol class="etapes"><li>Demande en ligne</li><li>Traitement par la commune</li><li>Paiement</li><li>Document en PDF</li></ol>
    <h2>Nos services en ligne</h2><div class="grille">${Object.entries(DOCUMENTS).map(([id, d]) => `<div class="carte">
      <h3>${esc(d.titre)}</h3><p>${esc(SERVICES[d.service].titre)}<br>${d.tarif} FC · ${d.delai[0]} à ${d.delai[1]} jours ouvrables</p>
      <a href="#demande/${id}">Demander</a></div>`).join("")}</div>`;
}

function demande(id) {
  courant = Object.hasOwn(DOCUMENTS, id) ? id : "naissance";
  vue.innerHTML = `<div class="non-imprime"><h1>Faire une demande</h1>
    <p class="info">Démonstration : utilisez des <strong>noms fictifs</strong>. Rien n'est envoyé ni enregistré.</p>
    <div class="carte"><div id="choix" class="choix" role="group" aria-label="Choisir le document">${Object.entries(DOCUMENTS).map(([k, d]) =>
      `<button type="button" data-doc="${k}">${esc(d.titre)}</button>`).join("")}</div>
      <form id="infos"></form>
      <p><button id="imprimer" type="button">Imprimer / enregistrer en PDF</button></p></div></div>
    <div id="apercu" class="feuille"></div>`;
  choix = document.getElementById("choix");
  infos = document.getElementById("infos");
  choix.onclick = (e) => { const b = e.target.closest("button"); if (b) location.hash = `demande/${b.dataset.doc}`; };
  infos.oninput = dessiner;
  infos.onsubmit = (e) => e.preventDefault();
  document.getElementById("imprimer").onclick = () => print();
  formulaire();
}

// Le suivi et la vérification ont besoin du serveur, absent de GitHub Pages.
function indisponible(titre) {
  vue.innerHTML = `<h1>${titre}</h1><div class="carte"><p>Cette fonction utilise le serveur et la base de données.
    Elle n'est pas disponible dans la version en ligne : lancez l'application complète sur un ordinateur.</p>
    <a href="#">Retour à l'accueil</a></div>`;
}

function router() {
  const [page, id] = location.hash.slice(1).split("/");
  if (page === "demande") demande(id);
  else if (Object.hasOwn(DOCUMENTS, page)) demande(page); // ancien lien #bonne-vie
  else if (page === "suivi") indisponible("Suivre ma demande");
  else if (page === "verifier") indisponible("Vérifier un document");
  else accueil();
}

function formulaire() {
  choix.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.doc === courant));
  infos.innerHTML = DOCUMENTS[courant].champs.filter((c) => !c.agent).map((c) => `<label>${esc(c.label)}${c.choix
    ? `<select name="${c.id}">${c.choix.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`
    : `<input name="${c.id}" type="${c.type || "text"}" maxlength="80" autocomplete="off">`}</label>`).join("");
  dessiner();
}

function dessiner() {
  const d = DOCUMENTS[courant], vide = "……………";
  const saisie = Object.fromEntries(new FormData(infos));
  const i = Object.fromEntries(d.champs.map((c) => [c.id, saisie[c.id] || (c.agent ? "(complété par la commune)" : vide)]));
  i.pere = saisie.pere; i.numero = saisie.numero;
  const date = (v) => v.split("-").reverse().join("/");
  let titre = d.titre, paragraphes;
  if (courant === "deces") {
    paragraphes = d.champs.map((c) => `${c.label} : ${c.type === "date" && saisie[c.id] ? date(saisie[c.id]) : i[c.id]}`);
  } else {
    const complete = /^\d{4}-\d{2}-\d{2}$/.test(saisie.date_naissance);
    i.date_naissance = complete ? saisie.date_naissance : "2000-01-01";
    let texte = (courant === "naissance" ? attestationNaissance : certificatBonneVie)(i, { commune });
    if (!complete) texte = texte.replace(dateEnToutesLettres("2000-01-01"), `le ${vide}`).replace("le 01/01/2000", `le ${vide}`);
    if (courant === "bonne-vie") titre = "Certificat de bonne conduite, vie et mœurs et de civisme";
    paragraphes = texte.split("\n");
  }
  document.getElementById("apercu").innerHTML = `
    <div class="ville"><small>République Démocratique du Congo</small>VILLE<br>DE KINSHASA</div>
    <p><strong>${esc(commune)}<br>${esc(SERVICES[d.service].titre)}</strong></p>
    <h3>${esc(titre)}</h3>${paragraphes.map((p) => `<p>${esc(p)}</p>`).join("")}
    <div class="bas"><p class="signature">Signature et sceau de la commune</p>
    <p><small>Document fictif de démonstration (travail scolaire), sans aucune valeur.</small></p></div>
    <span class="specimen">SPÉCIMEN</span>`;
}

addEventListener("hashchange", router);
router();
