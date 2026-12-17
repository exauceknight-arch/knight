// Démo : remplace le serveur par une copie de l'API qui tourne dans le navigateur.
// Les données sont fictives et partagées entre l'app citoyens et l'espace agents via la page parente.
// Rien n'est envoyé : les SMS s'affichent dans le panneau « Téléphone du citoyen ».
(function () {
  "use strict";
  const STATUTS = {
    envoyee: { label: "Envoyée" }, traitement: { label: "En traitement" }, complement: { label: "Pièces manquantes" },
    prete: { label: "Prête à retirer" }, retiree: { label: "Retirée" }, rejetee: { label: "Rejetée" }
  };
  const TRANSITIONS = {
    envoyee: ["traitement", "complement", "rejetee"], traitement: ["complement", "prete", "rejetee"],
    complement: ["traitement", "rejetee"], prete: ["retiree"], retiree: [], rejetee: []
  };

  // Base partagée : celle de la page parente si accessible, sinon une base propre à ce cadre.
  let store;
  try { store = window.parent !== window && window.parent.__mdcDemo; } catch { store = null; }
  // Seule sur l'écran (application Android de démo) : les données sont gardées sur l'appareil.
  const autonome = !store && window.parent === window && !document.querySelector("iframe") && !!window.DOCUMENTS;
  const CLE = "mdc.demo.store";
  if (!store && autonome) {
    try {
      const sauve = JSON.parse(localStorage.getItem(CLE));
      if (sauve && Array.isArray(sauve.demandes)) store = window.__mdcDemo = { ...sauve, listeners: new Set() };
    } catch {}
  }
  if (!store) store = window.__mdcDemo = window.__mdcDemo || creerBase();
  const persister = () => {
    if (!autonome) return;
    try { const { listeners, ...data } = store; localStorage.setItem(CLE, JSON.stringify(data)); } catch {}
  };

  function creerBase() {
    const H = 3600e3, J = 24 * H, now = Date.now();
    const s = {
      agents: [
        { id: 1, email: "admin@demo.cd", nom: "Administrateur démo", role: "admin", commune: null, actif: true, pw: "demo" },
        { id: 2, email: "lemba@demo.cd", nom: "Agent Lemba", role: "agent", commune: "Lemba", actif: true, pw: "demo" },
        { id: 3, email: "gombe@demo.cd", nom: "Agent Gombe", role: "agent", commune: "Gombe", actif: true, pw: "demo" }
      ],
      demandes: [], historique: [], sms: [], seq: 10, listeners: new Set()
    };
    // Demandes fictives
    const ex = [
      ["acte-naissance", "Lemba", "Mbuyi Kalala", "+243 812 345 678", "Inscription scolaire", ["traitement"], 3 * J],
      ["attestation-residence", "Lemba", "Nsimba Lukeni", "0998 765 432", "Ouverture de compte", [], 5 * H],
      ["attestation-celibat", "Lemba", "Kabeya Mujinga", "0851 112 233", "Mariage", ["traitement", "prete"], 6 * J],
      ["composition-menage", "Lemba", "Ilunga Mwamba", "0823 456 789", "", ["complement"], 2 * J],
      ["acte-deces", "Gombe", "Lukusa Tshibola", "0977 654 321", "Succession", ["traitement"], 1 * J],
      ["perte-pieces", "Gombe", "Mukendi Ngalula", "0812 000 111", "", [], 2 * H],
      ["acte-mariage", "Ngaliema", "Kasongo Mbombo", "0899 123 456", "Visa", ["traitement", "prete", "retiree"], 9 * J]
    ];
    const notes = { complement: "Apportez les actes de naissance des enfants." };
    ex.forEach(([doc, commune, nom, tel, motif, etapes, age], i) => {
      const t0 = now - age;
      const ref = `KIN-2612${String(10 + i).padStart(2, "0")}-${["A7KQ2M", "B3XR9P", "C8NW4T", "D2HJ6V", "E5PL3Z", "F9TM7K", "G4QB8N"][i]}`;
      s.demandes.push({ ref, doc, commune, nom, tel, motif, statut: etapes.at(-1) || "envoyee", created_at: t0, updated_at: t0 });
      s.historique.push({ ref, statut: "envoyee", note: "", agent: null, created_at: t0 });
      etapes.forEach((st, k) => s.historique.push({ ref, statut: st, note: notes[st] || "", agent: commune === "Gombe" ? "Agent Gombe" : "Agent Lemba", created_at: t0 + (k + 1) * (age / (etapes.length + 1)) }));
    });
    return s;
  }

  const catalogue = () => ({ communes: window.COMMUNES, documents: window.DOCUMENTS.map(({ id, titre }) => ({ id, titre })), statuts: STATUTS, transitions: TRANSITIONS });
  const titre = (id) => (window.DOCUMENTS.find((d) => d.id === id) || {}).titre || id;
  const digits = (s) => String(s || "").replace(/\D/g, "");
  const gsm = (t) => t.replace(/[êë]/g, "e").replace(/[ôö]/g, "o").replace(/[îï]/g, "i").replace(/[ûü]/g, "u").replace(/ç/g, "c").replace(/°/g, "o").replace(/[’‘]/g, "'");

  function sms(d, message) {
    store.sms.push({ id: ++store.seq, ref: d.ref, tel: d.tel, message: gsm(message), at: Date.now() });
    store.listeners.forEach((fn) => { try { fn(); } catch {} });
  }
  function smsStatut(d, statut, note) {
    let m = `${titre(d.doc)} (${d.ref}), commune de ${d.commune} : ${STATUTS[statut].label}.`;
    if (statut === "prete") m += " Présentez-vous au bureau de l'état civil avec votre pièce d'identité.";
    else if ((statut === "complement" || statut === "rejetee") && note) m += " " + note;
    sms(d, m);
  }

  let session = null; // agent connecté dans ce cadre
  const pub = (a) => ({ id: a.id, email: a.email, nom: a.nom, role: a.role, commune: a.commune, actif: a.actif });
  class E extends Error { constructor(s, m) { super(m); this.status = s; } }
  const needAgent = () => { if (!session || !session.actif) throw new E(401, "Connexion requise"); return session; };
  const needAdmin = () => { const a = needAgent(); if (a.role !== "admin") throw new E(403, "Réservé aux administrateurs"); return a; };
  const visible = (a, ref) => {
    const d = store.demandes.find((x) => x.ref === ref);
    if (!d || (a.role !== "admin" && d.commune !== a.commune)) throw new E(404, "Demande introuvable");
    return d;
  };
  const hist = (ref) => store.historique.filter((h) => h.ref === ref).sort((x, y) => x.created_at - y.created_at);
  const smsDe = (ref) => store.sms.filter((n) => n.ref === ref).map((n) => ({ id: n.id, message: n.message, envoye: 1, tentatives: 1, created_at: n.at, envoye_at: n.at }));
  const detail = (d) => ({ ...d, historique: hist(d.ref), transitions: TRANSITIONS[d.statut], sms: smsDe(d.ref) });

  function stats(commune) {
    const ds = store.demandes.filter((d) => !commune || d.commune === commune);
    const parStatut = Object.fromEntries(Object.keys(STATUTS).map((s) => [s, 0]));
    const parDoc = {};
    ds.forEach((d) => { parStatut[d.statut]++; parDoc[d.doc] = (parDoc[d.doc] || 0) + 1; });
    const delais = ds.map((d) => { const h = hist(d.ref).find((x) => x.statut === "prete"); return h && h.created_at - d.created_at; }).filter(Boolean);
    return {
      commune: commune || null, total: ds.length, parStatut,
      parDocument: Object.entries(parDoc).map(([doc, n]) => ({ doc, n })).sort((a, b) => b.n - a.n),
      delaiMoyenJours: delais.length ? Math.round(delais.reduce((a, b) => a + b, 0) / delais.length / 864e4) / 10 : null
    };
  }

  function handle(method, url, body) {
    const p = url.pathname.replace(/^.*?\/api\//, "/api/");
    const qs = url.searchParams;
    let m;
    if (method === "GET" && p === "/api/catalogue") return catalogue();

    if (method === "POST" && p === "/api/demandes") {
      if (!window.DOCUMENTS.some((d) => d.id === body.doc)) throw new E(400, "Document inconnu");
      if (!window.COMMUNES.includes(body.commune)) throw new E(400, "Commune inconnue");
      if (!String(body.nom || "").trim()) throw new E(400, "Champ obligatoire : nom");
      if (digits(body.tel).length < 9) throw new E(400, "Numéro de téléphone invalide");
      const now = new Date();
      const code = Array.from({ length: 6 }, () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[Math.floor(Math.random() * 32)]).join("");
      const ref = `KIN-${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${code}`;
      const d = { ref, doc: body.doc, commune: body.commune, nom: body.nom.trim(), tel: body.tel, motif: body.motif || "", statut: "envoyee", created_at: Date.now(), updated_at: Date.now() };
      store.demandes.push(d);
      store.historique.push({ ref, statut: "envoyee", note: "", agent: null, created_at: d.created_at });
      sms(d, `Demande reçue : ${titre(d.doc)}, commune de ${d.commune}. No de suivi ${ref}. Gardez ce numéro pour suivre votre demande.`);
      return [201, { ref, statut: "envoyee" }];
    }
    if (method === "GET" && (m = p.match(/^\/api\/demandes\/([^/]+)$/))) {
      const d = store.demandes.find((x) => x.ref === decodeURIComponent(m[1]));
      if (!d || digits(d.tel).slice(-9) !== digits(qs.get("tel")).slice(-9)) throw new E(404, "Demande introuvable");
      return { ref: d.ref, doc: d.doc, commune: d.commune, statut: d.statut, created_at: d.created_at, updated_at: d.updated_at, historique: hist(d.ref).map(({ statut, note, created_at }) => ({ statut, note, created_at })) };
    }

    if (method === "POST" && p === "/api/agent/login") {
      const a = store.agents.find((x) => x.email === String(body.email || "").toLowerCase().trim());
      if (!a || a.pw !== body.password || !a.actif) throw new E(401, "E-mail ou mot de passe incorrect");
      session = a; return { agent: pub(a) };
    }
    if (method === "POST" && p === "/api/agent/logout") { session = null; return { ok: true }; }
    if (method === "GET" && p === "/api/agent/me") return { agent: pub(needAgent()) };

    if (method === "GET" && p === "/api/agent/demandes") {
      const a = needAgent();
      const commune = a.role === "admin" ? qs.get("commune") : a.commune;
      const q = (qs.get("q") || "").toLowerCase();
      let items = store.demandes.filter((d) => (!commune || d.commune === commune) && (!qs.get("statut") || d.statut === qs.get("statut")) && (!qs.get("doc") || d.doc === qs.get("doc"))
        && (!q || [d.ref, d.nom, d.tel].some((v) => v.toLowerCase().includes(q))));
      items = items.sort((x, y) => y.created_at - x.created_at);
      return { items, total: items.length, page: 1, pages: 1 };
    }
    if (method === "GET" && (m = p.match(/^\/api\/agent\/demandes\/([^/]+)$/))) return detail(visible(needAgent(), decodeURIComponent(m[1])));
    if (method === "POST" && (m = p.match(/^\/api\/agent\/demandes\/([^/]+)\/statut$/))) {
      const a = needAgent();
      const d = visible(a, decodeURIComponent(m[1]));
      const statut = body.statut, note = String(body.note || "").trim();
      if (!TRANSITIONS[d.statut].includes(statut)) throw new E(409, `Passage impossible de « ${STATUTS[d.statut].label} » à « ${(STATUTS[statut] || {}).label || statut} »`);
      if ((statut === "complement" || statut === "rejetee") && !note) throw new E(400, "Indiquez au citoyen les pièces manquantes ou le motif du rejet");
      d.statut = statut; d.updated_at = Date.now();
      store.historique.push({ ref: d.ref, statut, note, agent: a.nom, created_at: Date.now() });
      smsStatut(d, statut, note);
      return detail(d);
    }
    if (method === "GET" && p === "/api/agent/stats") { const a = needAgent(); return stats(a.role === "admin" ? qs.get("commune") : a.commune); }

    if (method === "GET" && p === "/api/admin/agents") { needAdmin(); return { items: store.agents.map(pub) }; }
    if (method === "POST" && p === "/api/admin/agents") {
      needAdmin();
      const email = String(body.email || "").toLowerCase().trim();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new E(400, "E-mail invalide");
      if (!String(body.nom || "").trim()) throw new E(400, "Champ obligatoire : nom");
      if (String(body.password || "").length < 10) throw new E(400, "Le mot de passe doit faire au moins 10 caractères");
      if (store.agents.some((x) => x.email === email)) throw new E(409, "Un compte existe déjà avec cet e-mail");
      const a = { id: ++store.seq, email, nom: body.nom.trim(), role: body.role === "admin" ? "admin" : "agent", commune: body.role === "admin" ? null : body.commune, actif: true, pw: body.password };
      store.agents.push(a); return [201, { agent: pub(a) }];
    }
    if (method === "PATCH" && (m = p.match(/^\/api\/admin\/agents\/(\d+)$/))) {
      const admin = needAdmin();
      const a = store.agents.find((x) => x.id === Number(m[1]));
      if (!a) throw new E(404, "Agent introuvable");
      if (a.id === admin.id && body.actif === false) throw new E(400, "Vous ne pouvez pas désactiver votre propre compte");
      if (typeof body.actif === "boolean") a.actif = body.actif;
      return { agent: pub(a) };
    }
    if (method === "GET" && p === "/api/admin/sms") { needAdmin(); return { fournisseur: "démo (aucun SMS réel)", envoyes: store.sms.length, attente: 0, abandonnes: 0, problemes: [] }; }
    throw new E(404, "Route inconnue");
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = async function (input, init = {}) {
    const url = new URL(typeof input === "string" ? input : input.url, location.href);
    if (!/\/api\//.test(url.pathname)) return realFetch(input, init);
    const method = (init.method || "GET").toUpperCase();
    let body = {};
    try { body = init.body ? JSON.parse(init.body) : {}; } catch {}
    await new Promise((r) => setTimeout(r, 120)); // petite latence, comme un vrai serveur
    let status = 200, out;
    try {
      out = handle(method, url, body);
      if (Array.isArray(out)) [status, out] = out;
      if (method !== "GET") persister();
    } catch (e) {
      status = e.status || 500; out = { error: e.message };
    }
    return new Response(JSON.stringify(out), { status, headers: { "Content-Type": "application/json" } });
  };
})();
