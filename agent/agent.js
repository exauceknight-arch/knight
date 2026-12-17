(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const date = (ms) => new Date(ms).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });

  let me = null;
  let cat = null; // catalogue : communes, documents, statuts, transitions
  const state = { statut: "", q: "", doc: "", commune: "", page: 1, sel: null };

  // Libellés des boutons d'action selon le statut visé.
  const ACTION = {
    traitement: { label: "Prendre en charge", cls: "btn-blue" },
    complement: { label: "Demander des pièces", cls: "btn-ghost", note: "Pièces manquantes à apporter (envoyé par SMS au citoyen)" },
    prete: { label: "Marquer prête à retirer", cls: "btn" },
    retiree: { label: "Marquer retirée", cls: "btn-blue" },
    rejetee: { label: "Rejeter", cls: "btn-red", note: "Motif du rejet (envoyé par SMS au citoyen)" }
  };

  // ---------- API ----------
  async function api(method, path, body) {
    const res = await fetch(path, {
      method, credentials: "same-origin",
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined
    });
    const json = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.endsWith("/login")) { showLogin(); throw new Error("Session expirée, reconnectez-vous."); }
    if (!res.ok) throw new Error(json.error || `Erreur ${res.status}`);
    return json;
  }

  let toastTimer;
  function toast(msg, err) {
    const t = $("toast");
    t.textContent = msg; t.className = "toast" + (err ? " err" : ""); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3500);
  }

  const badge = (s) => `<span class="badge b-${esc(s)}">${esc(cat.statuts[s]?.label || s)}</span>`;
  const smsBadge = (n) => n.envoye === 1 ? '<span class="badge b-prete">Envoyé</span>'
    : n.envoye === 2 ? '<span class="badge b-rejetee">Échec</span>'
    : `<span class="badge b-traitement">En attente${n.tentatives ? ` (essai ${n.tentatives + 1})` : ""}</span>`;
  const docTitre = (id) => (cat.documents.find((d) => d.id === id) || {}).titre || id;

  // ---------- Connexion ----------
  function showLogin() {
    me = null;
    $("shell").hidden = true; $("login").hidden = false;
    $("email").focus();
  }

  $("loginForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("loginError").hidden = true;
    try {
      const r = await api("POST", "/api/agent/login", { email: $("email").value, password: $("password").value });
      $("password").value = "";
      await start(r.agent);
    } catch (err) {
      $("loginError").textContent = err.message; $("loginError").hidden = false;
    }
  });

  $("logout").addEventListener("click", async () => {
    await api("POST", "/api/agent/logout").catch(() => {});
    showLogin();
  });

  async function start(agent) {
    me = agent;
    cat = cat || await api("GET", "/api/catalogue");
    $("who").textContent = `${me.nom} · ${me.role === "admin" ? "Administrateur (toutes communes)" : "Commune de " + me.commune}`;
    $("tabAgents").hidden = me.role !== "admin";
    $("tabSms").hidden = me.role !== "admin";
    $("login").hidden = true; $("shell").hidden = false;
    route();
  }

  // ---------- Vue : demandes ----------
  async function viewDemandes() {
    const statutKeys = Object.keys(cat.statuts);
    const counts = await api("GET", "/api/agent/stats" + (state.commune ? `?commune=${encodeURIComponent(state.commune)}` : ""));
    $("main").innerHTML = `
      <div class="filters">
        <input type="search" id="q" placeholder="Rechercher : n° de suivi, nom, téléphone" value="${esc(state.q)}" aria-label="Rechercher">
        <select id="fdoc" aria-label="Document"><option value="">Tous les documents</option>
          ${cat.documents.map((d) => `<option value="${esc(d.id)}" ${d.id === state.doc ? "selected" : ""}>${esc(d.titre)}</option>`).join("")}</select>
        ${me.role === "admin" ? `<select id="fcommune" aria-label="Commune"><option value="">Toutes les communes</option>
          ${cat.communes.map((c) => `<option ${c === state.commune ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>` : ""}
      </div>
      <div class="chips" role="group" aria-label="Filtrer par statut">
        <button class="chip" data-s="" aria-pressed="${!state.statut}">Toutes <b>${counts.total}</b></button>
        ${statutKeys.map((s) => `<button class="chip" data-s="${s}" aria-pressed="${state.statut === s}">${esc(cat.statuts[s].label)} <b>${counts.parStatut[s]}</b></button>`).join("")}
      </div>
      <div class="split">
        <div class="panel" id="list"></div>
        <div class="panel panel-pad detail" id="detail"><p class="muted">Sélectionnez une demande pour la traiter.</p></div>
      </div>`;

    let t;
    $("q").addEventListener("input", (e) => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; state.page = 1; loadList(); }, 250); });
    $("fdoc").addEventListener("change", (e) => { state.doc = e.target.value; state.page = 1; loadList(); });
    $("fcommune")?.addEventListener("change", (e) => { state.commune = e.target.value; state.page = 1; viewDemandes(); });
    document.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => {
      state.statut = b.dataset.s; state.page = 1;
      document.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x === b));
      loadList();
    }));
    await loadList();
    if (state.sel) loadDetail(state.sel);
  }

  async function loadList() {
    const p = new URLSearchParams();
    for (const k of ["statut", "q", "doc", "commune", "page"]) if (state[k]) p.set(k, state[k]);
    const r = await api("GET", "/api/agent/demandes?" + p);
    const el = $("list");
    if (!el) return;
    if (!r.items.length) { el.innerHTML = `<div class="empty">Aucune demande pour ces filtres.</div>`; return; }
    el.innerHTML = `
      <div style="overflow-x:auto"><table>
        <thead><tr><th>N° de suivi</th><th>Document</th><th>Demandeur</th>${me.role === "admin" ? "<th>Commune</th>" : ""}<th>Reçue le</th><th>Statut</th></tr></thead>
        <tbody>${r.items.map((d) => `
          <tr data-ref="${esc(d.ref)}" tabindex="0" class="${d.ref === state.sel ? "sel" : ""}">
            <td class="ref">${esc(d.ref)}</td><td>${esc(docTitre(d.doc))}</td>
            <td>${esc(d.nom)}<br><span class="muted">${esc(d.tel)}</span></td>
            ${me.role === "admin" ? `<td>${esc(d.commune)}</td>` : ""}
            <td>${date(d.created_at)}</td><td>${badge(d.statut)}</td>
          </tr>`).join("")}</tbody>
      </table></div>
      <div class="pager"><span class="muted">${r.total} demande(s) · page ${r.page}/${r.pages}</span>
        <button class="btn btn-small btn-ghost" id="prev" ${r.page <= 1 ? "disabled" : ""}>Précédente</button>
        <button class="btn btn-small btn-ghost" id="next" ${r.page >= r.pages ? "disabled" : ""}>Suivante</button></div>`;
    el.querySelectorAll("tbody tr").forEach((tr) => {
      const open = () => { state.sel = tr.dataset.ref; el.querySelectorAll("tr.sel").forEach((x) => x.classList.remove("sel")); tr.classList.add("sel"); loadDetail(state.sel); };
      tr.addEventListener("click", open);
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    $("prev").onclick = () => { state.page--; loadList(); };
    $("next").onclick = () => { state.page++; loadList(); };
  }

  async function loadDetail(ref) {
    let d;
    try { d = await api("GET", `/api/agent/demandes/${encodeURIComponent(ref)}`); }
    catch (e) { $("detail").innerHTML = `<p class="error">${esc(e.message)}</p>`; return; }
    const needsNote = d.transitions.some((s) => ACTION[s]?.note);
    $("detail").innerHTML = `
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:start">
        <h2 class="ref" style="font-size:1.05rem">${esc(d.ref)}</h2>${badge(d.statut)}
      </div>
      <dl>
        <dt>Document</dt><dd><strong>${esc(docTitre(d.doc))}</strong></dd>
        <dt>Demandeur</dt><dd>${esc(d.nom)}</dd>
        <dt>Téléphone</dt><dd>${esc(d.tel)}</dd>
        <dt>Commune</dt><dd>${esc(d.commune)}</dd>
        <dt>Motif</dt><dd>${d.motif ? esc(d.motif) : '<span class="muted">Non précisé</span>'}</dd>
        <dt>Reçue le</dt><dd>${date(d.created_at)}</dd>
      </dl>
      <h2>Historique</h2>
      <ol class="timeline">${d.historique.map((h) => `
        <li><strong>${esc(cat.statuts[h.statut]?.label || h.statut)}</strong> · <span class="muted">${date(h.created_at)}${h.agent ? " · " + esc(h.agent) : " · citoyen"}</span>
        ${h.note ? `<div class="note">${esc(h.note)}</div>` : ""}</li>`).join("")}</ol>
      ${d.sms && d.sms.length ? `<h2>SMS au citoyen</h2>
        <ul class="sms-list">${d.sms.map((n) => `<li>${smsBadge(n)} <span class="muted">${date(n.envoye_at || n.created_at)}</span>
          <div class="sms-msg">${esc(n.message)}</div>${n.derniere_erreur ? `<div class="error" style="font-size:.85rem">${esc(n.derniere_erreur)}</div>` : ""}</li>`).join("")}</ul>` : ""}
      ${d.transitions.length ? `
        <div class="actions">
          ${needsNote ? `<label>Message au citoyen <span class="muted" style="font-weight:400">(obligatoire pour demander des pièces ou rejeter)</span>
            <textarea id="note" maxlength="500" placeholder="Ex. : apportez l'attestation de naissance de la maternité."></textarea></label>` : ""}
          <div class="row">${d.transitions.map((s) => `<button class="btn ${ACTION[s]?.cls || ""}" data-to="${s}">${esc(ACTION[s]?.label || cat.statuts[s].label)}</button>`).join("")}</div>
          <p class="muted" style="margin:0;font-size:.85rem">Le citoyen est prévenu par SMS à chaque changement.</p>
        </div>` : `<p class="muted">Dossier clos.</p>`}`;

    $("detail").querySelectorAll("[data-to]").forEach((b) => b.addEventListener("click", async () => {
      const to = b.dataset.to;
      const note = $("note")?.value.trim() || "";
      if (ACTION[to]?.note && !note) { toast(ACTION[to].note + " : à remplir.", true); $("note").focus(); return; }
      b.disabled = true;
      try {
        await api("POST", `/api/agent/demandes/${encodeURIComponent(d.ref)}/statut`, { statut: to, note });
        toast(`Demande ${d.ref} : ${cat.statuts[to].label}`);
        await viewDemandes();
      } catch (e) { toast(e.message, true); b.disabled = false; }
    }));
  }

  // ---------- Vue : statistiques ----------
  async function viewStats() {
    const s = await api("GET", "/api/agent/stats" + (state.commune ? `?commune=${encodeURIComponent(state.commune)}` : ""));
    const enCours = s.parStatut.envoyee + s.parStatut.traitement + s.parStatut.complement;
    const max = Math.max(1, ...s.parDocument.map((x) => x.n));
    $("main").innerHTML = `
      <h1>Statistiques — ${esc(s.commune ? "Commune de " + s.commune : "Toutes les communes")}</h1>
      <p class="muted">Depuis la mise en service.</p>
      ${me.role === "admin" ? `<p><select id="fcommune" aria-label="Commune"><option value="">Toutes les communes</option>
        ${cat.communes.map((c) => `<option ${c === state.commune ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></p>` : ""}
      <div class="kpis">
        <div class="kpi"><div class="n">${s.total}</div><div class="l">Demandes reçues</div></div>
        <div class="kpi"><div class="n">${enCours}</div><div class="l">À traiter ou en cours</div></div>
        <div class="kpi"><div class="n">${s.parStatut.prete}</div><div class="l">Prêtes, en attente de retrait</div></div>
        <div class="kpi"><div class="n">${s.delaiMoyenJours ?? "—"}</div><div class="l">Jours en moyenne jusqu'à « prête »</div></div>
      </div>
      <div class="grid2">
        <div class="panel panel-pad"><h2>Par statut</h2><div class="bars">
          ${Object.entries(s.parStatut).map(([k, n]) => `<div class="bar"><span>${esc(cat.statuts[k].label)}</span>
            <div class="track"><div class="fill" style="width:${(n / Math.max(1, s.total)) * 100}%"></div></div><span class="v">${n}</span></div>`).join("")}
        </div></div>
        <div class="panel panel-pad"><h2>Documents les plus demandés</h2><div class="bars">
          ${s.parDocument.length ? s.parDocument.map((x) => `<div class="bar"><span>${esc(docTitre(x.doc))}</span>
            <div class="track"><div class="fill" style="width:${(x.n / max) * 100}%"></div></div><span class="v">${x.n}</span></div>`).join("") : '<p class="muted">Aucune demande pour l\'instant.</p>'}
        </div></div>
      </div>`;
    $("fcommune")?.addEventListener("change", (e) => { state.commune = e.target.value; viewStats(); });
  }

  // ---------- Vue : comptes agents (admin) ----------
  async function viewAgents() {
    if (me.role !== "admin") { location.hash = "#demandes"; return; }
    const r = await api("GET", "/api/admin/agents");
    $("main").innerHTML = `
      <h1>Comptes agents</h1>
      <p class="muted">Un agent ne voit et ne traite que les demandes de sa commune.</p>
      <div class="panel panel-pad" style="margin:16px 0">
        <h2>Nouveau compte</h2>
        <form id="newAgent" class="form-grid">
          <label>Nom <input id="na-nom" required maxlength="120"></label>
          <label>E-mail <input id="na-email" type="email" required autocomplete="off"></label>
          <label>Rôle <select id="na-role"><option value="agent">Agent communal</option><option value="admin">Administrateur</option></select></label>
          <label id="na-commune-l">Commune <select id="na-commune">${cat.communes.map((c) => `<option>${esc(c)}</option>`).join("")}</select></label>
          <label>Mot de passe provisoire <input id="na-password" type="password" required minlength="10" autocomplete="new-password"></label>
          <button class="btn btn-blue" type="submit">Créer le compte</button>
        </form>
      </div>
      <div class="panel" style="overflow-x:auto"><table>
        <thead><tr><th>Nom</th><th>E-mail</th><th>Rôle</th><th>Commune</th><th>État</th><th></th></tr></thead>
        <tbody>${r.items.map((a) => `<tr style="cursor:default">
          <td>${esc(a.nom)}</td><td>${esc(a.email)}</td><td>${a.role === "admin" ? "Administrateur" : "Agent"}</td>
          <td>${esc(a.commune || "Toutes")}</td><td>${a.actif ? "Actif" : '<span class="muted">Désactivé</span>'}</td>
          <td>${a.id === me.id ? "" : `<button class="btn btn-small btn-ghost" data-id="${a.id}" data-actif="${a.actif}">${a.actif ? "Désactiver" : "Réactiver"}</button>`}</td>
        </tr>`).join("")}</tbody>
      </table></div>`;

    $("na-role").addEventListener("change", (e) => { $("na-commune-l").hidden = e.target.value === "admin"; });
    $("newAgent").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("POST", "/api/admin/agents", {
          nom: $("na-nom").value, email: $("na-email").value, role: $("na-role").value,
          commune: $("na-commune").value, password: $("na-password").value
        });
        toast("Compte créé. Communiquez le mot de passe provisoire à l'agent.");
        viewAgents();
      } catch (err) { toast(err.message, true); }
    });
    $("main").querySelectorAll("[data-id]").forEach((b) => b.addEventListener("click", async () => {
      try { await api("PATCH", `/api/admin/agents/${b.dataset.id}`, { actif: b.dataset.actif !== "true" }); viewAgents(); }
      catch (err) { toast(err.message, true); }
    }));
  }

  // ---------- Vue : SMS (admin) ----------
  async function viewSms() {
    if (me.role !== "admin") { location.hash = "#demandes"; return; }
    const r = await api("GET", "/api/admin/sms");
    $("main").innerHTML = `
      <h1>SMS aux citoyens</h1>
      <p class="muted">Fournisseur : <strong>${esc(r.fournisseur)}</strong>${r.fournisseur === "console" ? " — aucun SMS réel n'est envoyé, les messages s'affichent dans la console du serveur." : ""}</p>
      <div class="kpis">
        <div class="kpi"><div class="n">${r.envoyes}</div><div class="l">Envoyés</div></div>
        <div class="kpi"><div class="n">${r.attente}</div><div class="l">En attente</div></div>
        <div class="kpi"><div class="n" style="color:var(--rouge)">${r.abandonnes}</div><div class="l">Abandonnés</div></div>
      </div>
      <div class="panel" style="overflow-x:auto">
        <h2 style="padding:16px 16px 0">Échecs et nouvelles tentatives</h2>
        ${r.problemes.length ? `<table>
          <thead><tr><th>N° de suivi</th><th>Téléphone</th><th>État</th><th>Erreur</th><th>Créé le</th><th></th></tr></thead>
          <tbody>${r.problemes.map((n) => `<tr style="cursor:default">
            <td class="ref">${esc(n.ref)}</td><td>${esc(n.tel)}</td><td>${smsBadge(n)}</td>
            <td>${esc(n.derniere_erreur || "")}${n.envoye === 0 && n.prochain_essai ? `<br><span class="muted">Prochain essai : ${date(n.prochain_essai)}</span>` : ""}</td>
            <td>${date(n.created_at)}</td>
            <td><button class="btn btn-small btn-ghost" data-renvoyer="${n.id}">Renvoyer maintenant</button></td>
          </tr>`).join("")}</tbody></table>` : `<div class="empty">Aucun échec d'envoi.</div>`}
      </div>`;
    $("main").querySelectorAll("[data-renvoyer]").forEach((b) => b.addEventListener("click", async () => {
      b.disabled = true;
      try { await api("POST", `/api/admin/sms/${b.dataset.renvoyer}/renvoyer`); toast("SMS remis en file d'envoi."); setTimeout(viewSms, 800); }
      catch (e) { toast(e.message, true); b.disabled = false; }
    }));
  }

  // ---------- Routeur ----------
  function route() {
    if (!me) return;
    const v = (location.hash.slice(1) || "demandes");
    document.querySelectorAll(".tabs a").forEach((a) => a.classList.toggle("active", a.dataset.view === v));
    const views = { demandes: viewDemandes, stats: viewStats, agents: viewAgents, sms: viewSms };
    (views[v] || viewDemandes)().catch((e) => toast(e.message, true));
  }
  window.addEventListener("hashchange", route);

  // Session déjà ouverte ?
  fetch("/api/agent/me", { credentials: "same-origin" })
    .then((r) => (r.ok ? r.json() : null))
    .then((r) => (r ? start(r.agent) : showLogin()))
    .catch(showLogin);
})();
