// Version en ligne (sans serveur) : imite l'API dans le navigateur. Les données restent
// dans le stockage du navigateur du visiteur ; rien n'est envoyé. Démonstration seulement.
"use strict";
(() => {
  const CLE = "admin-commune-demo";
  const COMMUNE = "Commune de démonstration";
  const AGENTS = {
    "etatcivil@demo.local": { nom: "Agent état civil (démo)", service: "etat-civil" },
    "population@demo.local": { nom: "Agent population (démo)", service: "population" }
  };
  // Dix comptes pour l'équipe : ils voient les deux services.
  for (let n = 1; n <= 10; n++) AGENTS[`admin${n}@demo.local`] = { nom: `Administrateur ${n}`, service: "admin" };
  const lire = () => JSON.parse(localStorage.getItem(CLE) || "[]");
  const ecrire = (l) => localStorage.setItem(CLE, JSON.stringify(l));
  const hexa = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
  const chiffres = (s) => String(s || "").replace(/\D/g, "").slice(-9);
  const echec = (code, message) => { throw Object.assign(new Error(message), { code }); };
  const noter = (d, statut, message = "", auteur) => d.historique.push({ statut, message, date: Date.now(), agent: auteur });
  const voit = (d) => [d.service, "admin"].includes(agent().service);
  const agent = () => AGENTS[sessionStorage.getItem(CLE)] || echec(401, "Connexion requise");
  const duService = (l, ref) => l.find((d) => d.ref === ref && voit(d)) || echec(404, "Demande introuvable");
  const aMoi = (l, b) => l.find((d) => d.ref === String(b.ref).trim().toUpperCase() && chiffres(d.telephone) === chiffres(b.telephone)) || echec(404, "Demande introuvable");
  const champs = (doc, source, parAgent) => Object.fromEntries(doc.champs.filter((c) => parAgent || !c.agent).map((c) => {
    const v = String((source || {})[c.id] || "").trim().slice(0, 200);
    if (c.requis && !v) echec(400, `Champ obligatoire : ${c.label}`);
    return [c.id, v];
  }));
  const vueCitoyen = (d) => ({ ref: d.ref, document: d.document, service: d.service, statut: d.statut, date_limite: d.date_limite,
    paye: !!d.paye_le, code: d.paye_le ? d.acte.code : null, pieces: d.pieces.length, historique: d.historique });
  const vueAgent = (d) => ({ ...d, acte: undefined, transitions: TRANSITIONS[d.statut] });

  function traiter(chemin, q, b) {
    const l = lire();
    const fin = (r) => { ecrire(l); return r; };
    if (chemin === "/api/catalogue") return { commune: COMMUNE, services: SERVICES, documents: DOCUMENTS, statuts: STATUTS, operateurs: OPERATEURS };
    if (chemin === "/api/demandes") {
      const doc = DOCUMENTS[b.document] || echec(400, "Document inconnu");
      if (!String(b.nom || "").trim() || chiffres(b.telephone).length < 9) echec(400, "Indiquez votre nom et un numéro de téléphone valide");
      const limite = new Date();
      for (let n = doc.delai[1]; n > 0;) { limite.setDate(limite.getDate() + 1); if (limite.getDay() % 6) n--; }
      const d = { ref: `AC-${hexa(4)}`, document: b.document, service: doc.service, nom: b.nom, telephone: b.telephone,
        informations: champs(doc, b.informations), statut: "recue", date_limite: limite.getTime(), pieces: [], historique: [], creee_le: Date.now() };
      noter(d, "recue");
      l.unshift(d);
      return fin(vueCitoyen(d));
    }
    if (chemin === "/api/suivi") return vueCitoyen(aMoi(l, b));
    if (chemin === "/api/pieces") {
      const d = aMoi(l, b);
      if (d.pieces.length >= 6) echec(409, "Maximum 6 fichiers");
      d.pieces.push({ id: d.pieces.length + 1, nom: String(b.nom).slice(0, 100) }); // le nom seulement, pas le fichier
      if (d.statut === "a_completer") { d.statut = "en_cours"; noter(d, "en_cours", "Pièces reçues du citoyen"); }
      return fin(vueCitoyen(d));
    }
    if (chemin === "/api/paiement") {
      const d = aMoi(l, b);
      if (d.statut !== "prete" || d.paye_le) echec(409, "Le paiement se fait une seule fois, quand le document est prêt");
      d.paye_le = Date.now();
      noter(d, "prete", "Paiement reçu (simulation)");
      return fin(vueCitoyen(d));
    }
    if (chemin === "/api/verifier") {
      const d = l.find((x) => x.paye_le && x.acte.code === String(b.code).trim().toUpperCase()) || echec(404, "Aucun document de ce navigateur ne correspond à ce code");
      const a = d.acte;
      return { ...a, date: a.delivre_at, paragraphes: a.texte ? a.texte.split("\n") : a.lignes.map(([x, v]) => `${x} : ${v || "—"}`) };
    }
    if (chemin === "/api/agent/connexion") {
      if (!AGENTS[b.email] || b.motDePasse !== "demo-commune") echec(401, "E-mail ou mot de passe incorrect");
      sessionStorage.setItem(CLE, b.email);
      return { agent: AGENTS[b.email] };
    }
    if (chemin === "/api/agent/deconnexion") { sessionStorage.removeItem(CLE); return { ok: true }; }
    if (chemin === "/api/agent/demandes") return { agent: agent(), demandes: l.filter(voit) };
    if (chemin === "/api/agent/demande") return vueAgent(duService(l, q.get("ref")));
    if (chemin === "/api/agent/statut") {
      const d = duService(l, b.ref), doc = DOCUMENTS[d.document];
      if (!TRANSITIONS[d.statut].includes(b.statut)) echec(409, "Action impossible dans l'état actuel");
      let message = String(b.message || "").trim().slice(0, 500);
      if (b.statut === "a_completer" && b.manquantes?.length) message = `Pièces manquantes : ${b.manquantes.join(" ; ")}. ${message}`.trim();
      if (["a_completer", "rejetee"].includes(b.statut) && !message) echec(400, "Indiquez les pièces manquantes ou le motif");
      if (b.statut === "prete") {
        const i = champs(doc, b.informations, true);
        const acte = { titre: doc.titre, commune: COMMUNE, ref: d.ref, code: hexa(6), delivre_at: Date.now(),
          service: SERVICES[d.service].titre, responsable: SERVICES[d.service].responsable,
          lignes: doc.champs.map((c) => [c.label, c.type === "date" && i[c.id] ? i[c.id].split("-").reverse().join("/") : i[c.id]]) };
        if (d.document === "naissance") acte.texte = attestationNaissance(i, { commune: COMMUNE });
        if (d.document === "bonne-vie") Object.assign(acte, { titre: "Certificat de bonne conduite, vie et mœurs et de civisme", responsable: "Le Bourgmestre", texte: certificatBonneVie(i, { commune: COMMUNE }) });
        Object.assign(d, { informations: i, acte });
      }
      d.statut = b.statut;
      noter(d, b.statut, message, agent().nom);
      return fin(vueAgent(d));
    }
    echec(404, "Page introuvable");
  }

  window.fetch = async (adresse, options = {}) => {
    const u = new URL(adresse, "http://local");
    let statut = 200, data;
    try { data = traiter(u.pathname, u.searchParams, options.body ? JSON.parse(options.body) : {}); }
    catch (e) { statut = e.code || 500; data = { erreur: e.message }; }
    return new Response(JSON.stringify(data), { status: statut, headers: { "content-type": "application/json" } });
  };
})();
