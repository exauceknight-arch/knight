"use strict";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const choix = document.getElementById("doc"), infos = document.getElementById("infos");
const commune = "Commune de démonstration";

choix.innerHTML = Object.entries(DOCUMENTS).map(([id, d]) => `<option value="${id}">${esc(d.titre)}</option>`).join("");

function formulaire() {
  infos.innerHTML = DOCUMENTS[choix.value].champs.filter((c) => !c.agent).map((c) => `<label>${esc(c.label)}${c.choix
    ? `<select name="${c.id}">${c.choix.map((x) => `<option>${esc(x)}</option>`).join("")}</select>`
    : `<input name="${c.id}" type="${c.type || "text"}" maxlength="80" autocomplete="off">`}</label>`).join("");
  dessiner();
}

function dessiner() {
  const d = DOCUMENTS[choix.value], vide = "……………";
  const saisie = Object.fromEntries(new FormData(infos));
  const i = Object.fromEntries(d.champs.map((c) => [c.id, saisie[c.id] || (c.agent ? "(complété par la commune)" : vide)]));
  i.pere = saisie.pere; i.numero = saisie.numero;
  const date = (v) => v.split("-").reverse().join("/");
  let titre = d.titre, paragraphes;
  if (choix.value === "deces") {
    paragraphes = d.champs.map((c) => `${c.label} : ${c.type === "date" && saisie[c.id] ? date(saisie[c.id]) : i[c.id]}`);
  } else {
    const complete = /^\d{4}-\d{2}-\d{2}$/.test(saisie.date_naissance);
    i.date_naissance = complete ? saisie.date_naissance : "2000-01-01";
    let texte = (choix.value === "naissance" ? attestationNaissance : certificatBonneVie)(i, { commune });
    if (!complete) texte = texte.replace(dateEnToutesLettres("2000-01-01"), `le ${vide}`).replace("le 01/01/2000", `le ${vide}`);
    if (choix.value === "bonne-vie") titre = "Certificat de bonne conduite, vie et mœurs et de civisme";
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

choix.onchange = formulaire;
infos.oninput = dessiner;
infos.onsubmit = (e) => e.preventDefault();
document.getElementById("imprimer").onclick = () => print();
formulaire();
