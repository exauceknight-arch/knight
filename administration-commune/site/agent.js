"use strict";
const vue = document.getElementById("vue");
// Échappe tout texte avant affichage, contre les failles XSS (vol de session).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const jour = (ms) => new Date(ms).toLocaleDateString("fr-FR");
let cat;

async function api(chemin, data) {
  const r = await fetch(chemin, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.erreur), { code: r.status });
  return j;
}

function connexion() {
  document.getElementById("sortir").hidden = true;
  vue.innerHTML = `<form id="f" class="carte"><h1>Connexion</h1>
    <label>E-mail <input name="email" type="email" required autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <label>Mot de passe <input name="motDePasse" type="password" required autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <p class="erreur"></p><button>Se connecter</button></form>`;
  document.getElementById("f").onsubmit = async (e) => {
    e.preventDefault();
    try { await api("/api/agent/connexion", Object.fromEntries(new FormData(e.target))); await liste(); }
    catch (ex) { e.target.querySelector(".erreur").textContent = ex.message; }
  };
}

const enRetard = (d) => ["recue", "en_cours"].includes(d.statut) && d.date_limite < Date.now();

async function liste() {
  let r;
  try { r = await api("/api/agent/demandes"); } catch (e) { if (e.code === 401) return connexion(); throw e; }
  document.getElementById("titre").textContent = `${cat.services[r.agent.service]?.titre || "Administration (les deux services)"} — ${r.agent.nom}`;
  document.getElementById("lienSecurite").hidden = r.agent.service !== "admin";
  document.getElementById("lienComptes").hidden = !r.agent.principal;
  document.getElementById("monMdp").hidden = false;
  document.getElementById("sortir").hidden = false;
  vue.innerHTML = `<h1>Demandes</h1>
    <div class="carte tableau">${r.demandes.length ? `<table><tr><th>N°</th><th>Document</th><th>Demandeur</th><th>Limite</th><th>Statut</th></tr>
    ${r.demandes.map((d) => `<tr><td><button data-ref="${esc(d.ref)}">${esc(d.ref)}</button></td><td>${esc(cat.documents[d.document].titre)}</td>
      <td>${esc(d.nom)}</td><td>${jour(d.date_limite)}${enRetard(d) ? ' <span class="statut retard">retard</span>' : ""}</td>
      <td><span class="statut ${d.statut}">${esc(cat.statuts[d.statut])}</span>${d.paye_le ? " payé" : ""}</td></tr>`).join("")}</table>` : "Aucune demande."}</div>
    <div id="detail"></div>`;
  vue.querySelectorAll("[data-ref]").forEach((b) => { b.onclick = async () => detail(await api(`/api/agent/demande?ref=${b.dataset.ref}`)); });
}

function detail(d) {
  const doc = cat.documents[d.document], t = d.transitions;
  const zone = document.getElementById("detail");
  const saisie = (c) => `<label>${esc(c.label)}${c.requis ? " *" : ""}<input name="${c.id}" value="${esc(d.informations[c.id])}" type="${c.type || "text"}" ${t.length ? "" : "disabled"}></label>`;
  zone.innerHTML = `<div class="carte"><h2>${esc(d.ref)} — ${esc(doc.titre)} <span class="statut ${d.statut}">${esc(cat.statuts[d.statut])}</span></h2>
    <p>Demandeur : ${esc(d.nom)} — ${esc(d.telephone)}</p>
    <h3>Pièces reçues</h3>${d.pieces.length ? `<ul>${d.pieces.map((p) => `<li><a href="/api/agent/piece?id=${p.id}">${esc(p.nom)}</a></li>`).join("")}</ul>` : "<p>Aucune.</p>"}
    <h3>Informations à vérifier</h3><form id="infos">${doc.champs.map(saisie).join("")}</form>
    <h3>Historique</h3><ul>${d.historique.map((h) => `<li>${jour(h.date)} — ${esc(cat.statuts[h.statut])} ${esc(h.message)}${h.agent ? ` — ${esc(h.agent)}` : ""}</li>`).join("")}</ul>
    ${["prete", "delivree"].includes(d.statut) ? `<p><a class="bouton" href="/api/agent/pdf?ref=${esc(d.ref)}" target="_blank">Télécharger le document, pour le transférer au citoyen</a></p>` : ""}
    ${t.length ? `<h3>Décision</h3>
      ${t.includes("a_completer") ? `<p>Pièces manquantes :</p>${doc.pieces.map((p) => `<label class="case"><input type="checkbox" name="manque" value="${esc(p)}">${esc(p)}</label>`).join("")}` : ""}
      <label>Message au citoyen <textarea id="message"></textarea></label><p class="erreur"></p>
      <p>${t.map((s) => `<button data-s="${s}">${{ en_cours: "Prendre en charge", a_completer: "À compléter", prete: "Marquer prêt", rejetee: "Rejeter" }[s]}</button>`).join(" ")}</p>` : ""}</div>`;
  zone.querySelectorAll("[data-s]").forEach((b) => { b.onclick = async () => {
    try {
      await api("/api/agent/statut", {
        ref: d.ref, statut: b.dataset.s, message: document.getElementById("message").value,
        manquantes: [...zone.querySelectorAll("[name=manque]:checked")].map((x) => x.value),
        informations: Object.fromEntries(new FormData(document.getElementById("infos")))
      });
      await liste();
      detail(await api(`/api/agent/demande?ref=${d.ref}`));
    } catch (e) { zone.querySelector(".erreur").textContent = e.message; }
  }; });
  zone.scrollIntoView();
}

function monMotDePasse() {
  vue.innerHTML = `<form id="f" class="carte"><h1>Changer mon mot de passe</h1>
    <label>Mot de passe actuel <input name="ancienMotDePasse" type="password" required autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <label>Nouveau mot de passe (8 caractères au minimum) <input name="nouveauMotDePasse" type="password" required minlength="8" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <label>Confirmer le nouveau mot de passe <input name="confirmation" type="password" required autocapitalize="none" autocorrect="off" spellcheck="false"></label>
    <p class="erreur"></p><p class="ok"></p>
    <p><button>Changer le mot de passe</button> <button type="button" id="annuler">Annuler</button></p></form>`;
  document.getElementById("annuler").onclick = () => liste();
  document.getElementById("f").onsubmit = async (e) => {
    e.preventDefault();
    const zone = e.target.querySelector(".erreur"), ok = e.target.querySelector(".ok");
    zone.textContent = ""; ok.textContent = "";
    const d = Object.fromEntries(new FormData(e.target));
    if (d.nouveauMotDePasse !== d.confirmation) { zone.textContent = "Les deux mots de passe ne correspondent pas"; return; }
    try {
      await api("/api/agent/motdepasse", { ancienMotDePasse: d.ancienMotDePasse, nouveauMotDePasse: d.nouveauMotDePasse });
      ok.textContent = "Mot de passe changé. Vous pouvez retourner à vos demandes.";
      e.target.reset();
    } catch (ex) { zone.textContent = ex.message; }
  };
}

document.getElementById("monMdp").onclick = (e) => { e.preventDefault(); monMotDePasse(); };
document.getElementById("sortir").onclick = async (e) => { e.preventDefault(); await api("/api/agent/deconnexion", {}).catch(() => {}); connexion(); };
api("/api/catalogue").then((c) => { cat = c; liste(); });
