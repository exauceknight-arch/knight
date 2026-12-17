(function () {
  "use strict";

  const view = document.getElementById("view");
  const STORE = "mdc.demandes";

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
  const docById = (id) => DOCUMENTS.find((d) => d.id === id);
  const norm = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  // ---------- Demandes : le serveur fait foi, l'appareil garde la liste des numéros ----------
  // On mémorise sur l'appareil le n° de suivi et le téléphone, pour retrouver ses demandes.
  const loadDemandes = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch { return []; } };
  const saveDemandes = (list) => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch {} };
  const remember = (dm) => saveDemandes([...loadDemandes().filter((x) => x.ref !== dm.ref), dm]);

  async function api(method, path, body) {
    let res;
    try {
      res = await fetch((window.MDC_API_BASE || "") + path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined });
    } catch {
      throw new Error("Pas de connexion au serveur. Vérifiez votre connexion internet et réessayez.");
    }
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
    return json;
  }
  const suiviDemande = (ref, tel) => api("GET", `/api/demandes/${encodeURIComponent(ref)}?tel=${encodeURIComponent(tel)}`);

  const STATUTS = {
    envoyee: { label: "Envoyée", cls: "s-envoyee" },
    traitement: { label: "En traitement", cls: "s-traitement" },
    complement: { label: "Pièces manquantes", cls: "s-complement" },
    prete: { label: "Prête à retirer", cls: "s-prete" },
    retiree: { label: "Retirée", cls: "s-retiree" },
    rejetee: { label: "Rejetée", cls: "s-rejetee" }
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
        <p id="formError" class="note warn" role="alert" hidden></p>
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
      ? list.slice().reverse().map((dm) => `<div class="card dm" style="margin-bottom:12px" data-ref="${esc(dm.ref)}">${carteDemande(dm)}</div>`).join("")
      : `<div class="card"><p>Aucune demande enregistrée sur cet appareil.</p><p><a class="btn" href="#/demande">Faire une demande</a></p></div>`;
    return `
      <h1>Mes demandes</h1>
      <p class="muted">Le statut est mis à jour par les agents de la commune. Vous êtes aussi prévenu par SMS.</p>
      <div id="dmList">${items}</div>
      <h2>Suivre une autre demande</h2>
      <form id="trackForm" class="card">
        <label>Numéro de suivi <input name="ref" required placeholder="KIN-…" autocapitalize="characters"></label>
        <label>Téléphone utilisé pour la demande <input name="tel" type="tel" required placeholder="+243 …"></label>
        <p id="trackError" class="note warn" hidden></p>
        <button class="btn btn-blue" type="submit">Rechercher</button>
      </form>`;
  }

  function carteDemande(dm, info, erreur) {
    const d = docById(dm.doc);
    const s = info ? STATUTS[info.statut] || { label: info.statut, cls: "" } : null;
    const derniere = info && info.historique.length ? info.historique[info.historique.length - 1] : null;
    return `
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
        <strong>${esc(dm.ref)}</strong>
        ${s ? `<span class="status ${s.cls}">${s.label}</span>` : erreur ? `<span class="muted">Statut indisponible</span>` : `<span class="muted">Chargement…</span>`}
      </div>
      <h3 style="margin-top:6px">${esc(d ? d.titre : dm.doc)}</h3>
      <p>Commune de ${esc(dm.commune)} · ${new Date(dm.date).toLocaleDateString("fr-FR")}</p>
      ${derniere && derniere.note ? `<div class="note">💬 ${esc(derniere.note)}</div>` : ""}
      ${info && info.statut === "prete" ? `<div class="note">Présentez-vous au bureau de l'état civil avec votre pièce d'identité et ce numéro.</div>` : ""}
      ${erreur ? `<p class="muted" style="margin-top:6px">${esc(erreur)}</p>` : ""}`;
  }

  // Charge le statut de chaque demande depuis le serveur.
  function bindSuivi() {
    document.querySelectorAll(".dm").forEach(async (el) => {
      const dm = loadDemandes().find((x) => x.ref === el.dataset.ref);
      try { el.innerHTML = carteDemande(dm, await suiviDemande(dm.ref, dm.tel)); }
      catch (e) { el.innerHTML = carteDemande(dm, null, e.message); }
    });
    const form = document.getElementById("trackForm");
    if (!form) return;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const err = document.getElementById("trackError");
      err.hidden = true;
      try {
        const info = await suiviDemande(f.ref.trim().toUpperCase(), f.tel);
        remember({ ref: info.ref, tel: f.tel, doc: info.doc, commune: info.commune, date: info.created_at });
        render();
      } catch (ex) {
        err.textContent = /introuvable/i.test(ex.message) ? "Aucune demande ne correspond à ce numéro et ce téléphone." : ex.message;
        err.hidden = false;
      }
    });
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
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(form));
      const btn = form.querySelector("button[type=submit]");
      const err = document.getElementById("formError");
      err.hidden = true;
      btn.disabled = true; btn.textContent = "Envoi…";
      try {
        const r = await api("POST", "/api/demandes", { doc: f.doc, commune: f.commune, nom: f.nom, tel: f.tel, motif: f.motif });
        remember({ ref: r.ref, tel: f.tel, doc: f.doc, commune: f.commune, date: Date.now() });
        location.hash = `#/confirmation/${r.ref}`;
      } catch (ex) {
        err.textContent = ex.message; err.hidden = false;
        btn.disabled = false; btn.textContent = "Envoyer la demande";
      }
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
    bindSuivi();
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
