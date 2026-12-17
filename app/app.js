(function () {
  "use strict";

  const view = document.getElementById("view");
  const STORE = "mdc.demandes";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  const docById = (id) => DOCUMENTS.find((d) => d.id === id);
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ---------- Stockage local des demandes (prototype : sera remplacé par l'API) ----------
  const loadDemandes = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
  const saveDemandes = (list) => localStorage.setItem(STORE, JSON.stringify(list));
  const newRef = () => {
    const d = new Date();
    const ymd = d.toISOString().slice(2, 10).replace(/-/g, "");
    return `KIN-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  };
  const STATUTS = {
    envoyee: { label: "Envoyée", cls: "s-envoyee" },
    traitement: { label: "En traitement", cls: "s-traitement" },
    prete: { label: "Prête à retirer", cls: "s-prete" }
  };

  // ---------- Composants ----------
  const docCard = (d) => `
    <a class="card" href="#/document/${d.id}">
      <span class="tag">${CATEGORIES[d.categorie].icone} ${CATEGORIES[d.categorie].titre}</span>
      <h3>${esc(d.titre)}</h3>
      <p>${esc(d.resume)}</p>
    </a>`;

  const variationNote = `
    <div class="note">La liste, les frais et les délais peuvent varier d'une commune à l'autre :
    renseignez-vous au bureau de l'état civil de votre commune.</div>`;

  // ---------- Vues ----------
  function accueil() {
    return `
      <section class="hero">
        <h1>Vos documents communaux, sans perdre de temps</h1>
        <p>Trouvez quel document demander, dans quelle commune, avec quelles pièces, puis suivez votre demande.</p>
        <input class="search" id="q" type="search" placeholder="Ex. : acte de naissance, résidence…" aria-label="Rechercher un document">
      </section>
      <div id="results"></div>

      <h2>Accès rapides</h2>
      <div class="grid">
        ${["acte-naissance", "attestation-residence", "attestation-celibat", "composition-menage"].map((id) => docCard(docById(id))).join("")}
      </div>

      <h2>Ce qui ne vient pas de la commune</h2>
      <div class="card"><ul class="list">
        ${HORS_COMMUNE.map((h) => `<li><strong>${esc(h.titre)}</strong> : ${esc(h.service)}</li>`).join("")}
      </ul></div>
      ${variationNote}`;
  }

  function documents(filtre) {
    const blocs = Object.entries(CATEGORIES).map(([cat, c]) => {
      const docs = DOCUMENTS.filter((d) => d.categorie === cat);
      return `<h2>${c.icone} ${c.titre}</h2><div class="grid">${docs.map(docCard).join("")}</div>`;
    }).join("");
    return `
      <h1>Catalogue des documents</h1>
      <input class="search" id="q" type="search" placeholder="Rechercher…" value="${esc(filtre || "")}" aria-label="Rechercher un document">
      <div id="results"></div>
      <div id="all">${blocs}</div>
      <h2>🚫 Ce qui ne vient pas de la commune</h2>
      <div class="card"><ul class="list">
        ${HORS_COMMUNE.map((h) => `<li><strong>${esc(h.titre)}</strong> : ${esc(h.service)}</li>`).join("")}
      </ul></div>
      ${variationNote}`;
  }

  function fiche(id) {
    const d = docById(id);
    if (!d) return `<h1>Document introuvable</h1><a href="#/documents">Retour au catalogue</a>`;
    return `
      <a href="#/documents">← Catalogue</a>
      <span class="tag" style="display:block;width:max-content;margin-top:12px">${CATEGORIES[d.categorie].titre}</span>
      <h1>${esc(d.titre)}</h1>
      <p class="muted">${esc(d.resume)}</p>
      ${d.attention ? `<div class="note warn">⚠️ ${esc(d.attention)}</div>` : ""}
      <h2>📍 Où le demander</h2>
      <p>${esc(d.ou)}</p>
      <h2>🧾 Pièces généralement demandées</h2>
      <p class="muted">Liste indicative : à confirmer auprès de votre commune.</p>
      <ul class="list check">${d.pieces.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      ${variationNote}
      <p><a class="btn" href="#/demande/${d.id}">Préparer ma demande</a></p>`;
  }

  function demande(id) {
    return `
      <h1>Préparer une demande</h1>
      <p class="muted">Remplissez ce formulaire pour obtenir un numéro de suivi et la liste des pièces à apporter.</p>
      <form id="form">
        <label>Document
          <select name="doc" required>
            <option value="">Choisir…</option>
            ${DOCUMENTS.map((d) => `<option value="${d.id}" ${d.id === id ? "selected" : ""}>${esc(d.titre)}</option>`).join("")}
          </select>
        </label>
        <label>Commune
          <select name="commune" required>
            <option value="">Choisir…</option>
            ${COMMUNES.map((c) => `<option>${c}</option>`).join("")}
          </select>
        </label>
        <label>Nom complet <input name="nom" required autocomplete="name"></label>
        <label>Téléphone <input name="tel" type="tel" required placeholder="+243 …" autocomplete="tel"></label>
        <label>Motif (facultatif) <textarea name="motif" placeholder="Ex. : inscription scolaire, dossier de visa…"></textarea></label>
        <button class="btn btn-blue" type="submit">Envoyer la demande</button>
      </form>
      ${variationNote}`;
  }

  function confirmation(ref) {
    const dm = loadDemandes().find((x) => x.ref === ref);
    if (!dm) return suivi();
    const d = docById(dm.doc);
    return `
      <h1>✅ Demande enregistrée</h1>
      <div class="card">
        <p>Numéro de suivi</p>
        <p style="font-size:1.6rem;font-weight:800;color:var(--bleu);margin:4px 0">${esc(dm.ref)}</p>
        <p class="muted">${esc(d.titre)} · Commune de ${esc(dm.commune)}</p>
      </div>
      <h2>À apporter au bureau de l'état civil</h2>
      <ul class="list check">${d.pieces.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
      ${variationNote}
      <p><a class="btn" href="#/suivi">Voir mes demandes</a></p>`;
  }

  function suivi() {
    const list = loadDemandes();
    const items = list.length
      ? list.slice().reverse().map((dm) => {
          const d = docById(dm.doc);
          const s = STATUTS[dm.statut] || STATUTS.envoyee;
          return `<div class="card" style="margin-bottom:12px">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
              <strong>${esc(dm.ref)}</strong><span class="status ${s.cls}">${s.label}</span>
            </div>
            <h3 style="margin-top:6px">${esc(d ? d.titre : dm.doc)}</h3>
            <p>Commune de ${esc(dm.commune)} · ${new Date(dm.date).toLocaleDateString("fr-FR")}</p>
          </div>`;
        }).join("")
      : `<div class="card"><p>Aucune demande pour l'instant.</p><p><a class="btn" href="#/demande">Faire une demande</a></p></div>`;
    return `
      <h1>Mes demandes</h1>
      <p class="muted">Les statuts seront mis à jour par les agents de la commune une fois le service connecté.</p>
      ${items}`;
  }

  // ---------- Recherche ----------
  function bindSearch() {
    const q = document.getElementById("q");
    const out = document.getElementById("results");
    const all = document.getElementById("all");
    if (!q) return;
    const run = () => {
      const t = norm(q.value.trim());
      if (!t) { out.innerHTML = ""; if (all) all.hidden = false; return; }
      const hits = DOCUMENTS.filter((d) => norm(d.titre + " " + d.resume).includes(t));
      const hors = HORS_COMMUNE.filter((h) => norm(h.titre).includes(t));
      out.innerHTML = `<h2>Résultats</h2>` +
        (hits.length ? `<div class="grid">${hits.map(docCard).join("")}</div>` : "") +
        hors.map((h) => `<div class="note warn"><strong>${esc(h.titre)}</strong> n'est pas délivré par la commune : adressez-vous à <strong>${esc(h.service)}</strong>.</div>`).join("") +
        (!hits.length && !hors.length ? `<p class="muted">Aucun document trouvé.</p>` : "");
      if (all) all.hidden = true;
    };
    q.addEventListener("input", run);
    run();
  }

  function bindForm() {
    const form = document.getElementById("form");
    if (!form) return;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const dm = { ref: newRef(), doc: f.doc, commune: f.commune, nom: f.nom, tel: f.tel, motif: f.motif, statut: "envoyee", date: Date.now() };
      saveDemandes([...loadDemandes(), dm]);
      location.hash = `#/confirmation/${dm.ref}`;
    });
  }

  // ---------- Routeur ----------
  function render() {
    const [, route = "", param] = location.hash.replace(/^#/, "").split("/");
    const routes = {
      "": () => accueil(),
      documents: () => documents(),
      document: () => fiche(param),
      demande: () => demande(param),
      confirmation: () => confirmation(param),
      suivi: () => suivi()
    };
    view.innerHTML = (routes[route] || routes[""])();
    const tab = { "": "accueil", documents: "documents", document: "documents", demande: "demande", confirmation: "suivi", suivi: "suivi" }[route] || "accueil";
    document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
    bindSearch();
    bindForm();
    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }
  window.addEventListener("hashchange", render);
  render();

  // ---------- PWA : hors-ligne + installation ----------
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
  let deferred;
  const installBtn = document.getElementById("installBtn");
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; installBtn.hidden = false; });
  installBtn.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt(); await deferred.userChoice; deferred = null; installBtn.hidden = true;
  });
})();
