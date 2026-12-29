// Version en ligne (sans serveur) : imite l'API dans le navigateur. Les données restent
// dans le stockage du navigateur du visiteur ; rien n'est envoyé. Démonstration seulement.
"use strict";
(() => {
  const CLE = "admin-commune-demo";
  const CLE_CITOYENS = "admin-commune-demo-citoyens";
  const CLE_CITOYEN_CONNECTE = "admin-commune-demo-citoyen";
  const CLE_MOTS_DE_PASSE = "admin-commune-demo-mdp-agents"; // mots de passe changés par les agents eux-mêmes
  const COMMUNE = "Commune de démonstration";
  // Dix comptes d'équipe. Seules les empreintes SHA-256 sont écrites ici, jamais les mots de passe.
  // La vérification se fait dans le navigateur : elle ne protège que cette démonstration.
  const EMPREINTES = {
    "principal@commune.local": "b308bd15f642cd7a5830944a0cea7edcb8f59d0373ba502d454e23b9b4a3ab02",
    "heritier@equipe.local": "b85fac7ba0c2b4071a1a83adca2b4c5f175513f8d4afa2b2fcec3d0ee1e07615",
    "john.kalubadi@equipe.local": "0b7ee69edb8eaafe6d01b9359f472f5f0fa0ad0ae26a7c51ddcb50558853d4fa",
    "jeanpaul.beya@equipe.local": "ebf07d1b4e03d9ffb3a6bd1836a56a7a8308243b9cd803582373d781a0eef614",
    "anthony@equipe.local": "2c39b0f8983f53463e520e3db5cef0f5e17e5fd547d3a7a938ee42735f143515",
    "admin-reserve1@equipe.local": "90a9d1ea14d18c851a783d0e8ac99cd317a0df70620bb7f055ac08414e4f2896",
    "admin-reserve2@equipe.local": "c9c23540f4a904a93daa6a34618a09e6a98a3016e1a40be127bf49e7d891f20a",
    "admin-reserve3@equipe.local": "de45c3199ad13f9fe5482200367a39da40a22ae474dd888d45fc4c58c07f8133",
    "admin-reserve4@equipe.local": "36a7d3fc1a21ec7e25fe42c3aa293b56cd1d806ecb4985f430b891afcc5876c9",
    "admin-reserve5@equipe.local": "e11e1253edb83b7784ab4a571e98ef29f59add53b8fe9c88b9fbabd81804ca3d"
  };
  // Un agent qui change son mot de passe (voir /api/agent/motdepasse) écrase son empreinte ici,
  // dans le stockage du navigateur : ça n'efface pas EMPREINTES ci-dessus, juste cette démo.
  Object.assign(EMPREINTES, JSON.parse(localStorage.getItem(CLE_MOTS_DE_PASSE) || "{}"));
  const NOMS = {
    "principal@commune.local": "Tshiyoyo Ilunga Exauce", "heritier@equipe.local": "Mukwanga Mbulungu Heritier",
    "john.kalubadi@equipe.local": "Kalubadi Kalubadi John", "jeanpaul.beya@equipe.local": "Beya Longo Jean-Paul",
    "anthony@equipe.local": "Basukisa Lendo Anthony"
  };
  const AGENTS = Object.fromEntries(Object.keys(EMPREINTES).map((e) => [e, { nom: NOMS[e] || `Administrateur (réserve)`, service: "admin", principal: e === "principal@commune.local" }]));
  const sha256 = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, "0")).join("");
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
  const lireCitoyens = () => JSON.parse(localStorage.getItem(CLE_CITOYENS) || "[]");
  const ecrireCitoyens = (c) => localStorage.setItem(CLE_CITOYENS, JSON.stringify(c));
  const emailValide = (e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  const citoyenConnecte = () => {
    const email = sessionStorage.getItem(CLE_CITOYEN_CONNECTE);
    const c = email && lireCitoyens().find((x) => x.email === email);
    if (!c) echec(401, "Connexion requise");
    return c;
  };

  function traiter(chemin, q, b) {
    const l = lire();
    const fin = (r) => { ecrire(l); return r; };
    if (chemin === "/api/catalogue") return { commune: COMMUNE, services: SERVICES, documents: DOCUMENTS, statuts: STATUTS, operateurs: OPERATEURS };
    if (chemin === "/api/demandes") {
      const doc = DOCUMENTS[b.document] || echec(400, "Document inconnu");
      if (!String(b.nom || "").trim() || chiffres(b.telephone).length < 9) echec(400, "Indiquez votre nom et un numéro de téléphone valide");
      const limite = new Date();
      for (let n = doc.delai[1]; n > 0;) { limite.setDate(limite.getDate() + 1); if (limite.getDay() % 6) n--; }
      let citoyenEmail = null;
      try { citoyenEmail = citoyenConnecte().email; } catch { /* demande possible sans compte */ }
      const d = { ref: `AC-${hexa(4)}`, document: b.document, service: doc.service, nom: b.nom, telephone: b.telephone, citoyenEmail,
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
    if (chemin === "/api/compte/inscription") {
      const email = String(b.email || "").trim().toLowerCase();
      if (!emailValide(email)) echec(400, "E-mail invalide");
      if (!String(b.nom || "").trim()) echec(400, "Indiquez votre nom");
      if (chiffres(b.telephone).length < 9) echec(400, "Numéro de téléphone invalide");
      if (!b.motDePasse || String(b.motDePasse).length < 8) echec(400, "Mot de passe : 8 caractères au minimum");
      const citoyens = lireCitoyens();
      if (citoyens.some((c) => c.email === email)) echec(409, "Un compte existe déjà avec cet e-mail");
      citoyens.push({ email, nom: b.nom, telephone: b.telephone, empreinte: b.empreinteCitoyen });
      ecrireCitoyens(citoyens);
      sessionStorage.setItem(CLE_CITOYEN_CONNECTE, email);
      return { citoyen: { nom: b.nom, email, telephone: b.telephone } };
    }
    if (chemin === "/api/compte/connexion") {
      const email = String(b.email || "").trim().toLowerCase();
      const c = lireCitoyens().find((x) => x.email === email);
      if (!c || c.empreinte !== b.empreinteCitoyen) echec(401, "E-mail ou mot de passe incorrect");
      sessionStorage.setItem(CLE_CITOYEN_CONNECTE, email);
      return { citoyen: { nom: c.nom, email: c.email, telephone: c.telephone } };
    }
    if (chemin === "/api/compte/deconnexion") { sessionStorage.removeItem(CLE_CITOYEN_CONNECTE); return { ok: true }; }
    if (chemin === "/api/compte/moi") { const c = citoyenConnecte(); return { citoyen: { nom: c.nom, email: c.email, telephone: c.telephone } }; }
    if (chemin === "/api/compte/demandes") {
      const c = citoyenConnecte();
      return { demandes: l.filter((d) => d.citoyenEmail === c.email).map((d) => ({ ref: d.ref, document: d.document, statut: d.statut, date_limite: d.date_limite, paye_le: d.paye_le || null, creee_le: d.creee_le, vu_citoyen: d.vuCitoyen !== false ? 1 : 0 })) };
    }
    if (chemin === "/api/compte/notifications") {
      const c = citoyenConnecte();
      return { nonLues: l.filter((d) => d.citoyenEmail === c.email && d.vuCitoyen === false).length };
    }
    if (chemin === "/api/compte/notifications/vues") {
      const c = citoyenConnecte();
      l.forEach((d) => { if (d.citoyenEmail === c.email) d.vuCitoyen = true; });
      ecrire(l);
      return {};
    }
    if (chemin === "/api/verifier") {
      const d = l.find((x) => x.paye_le && x.acte.code === String(b.code).trim().toUpperCase()) || echec(404, "Aucun document de ce navigateur ne correspond à ce code");
      const a = d.acte;
      return { ...a, date: a.delivre_at, paragraphes: a.texte ? a.texte.split("\n") : a.lignes.map(([x, v]) => `${x} : ${v || "—"}`) };
    }
    if (chemin === "/api/agent/connexion") {
      const email = String(b.email || "").trim().toLowerCase();
      if (!AGENTS[email] || b.empreinte !== EMPREINTES[email]) echec(401, "E-mail ou mot de passe incorrect");
      sessionStorage.setItem(CLE, email);
      return { agent: AGENTS[email] };
    }
    if (chemin === "/api/agent/deconnexion") { sessionStorage.removeItem(CLE); return { ok: true }; }
    if (chemin === "/api/agent/motdepasse") {
      const email = sessionStorage.getItem(CLE) || echec(401, "Connexion requise");
      if (b.ancienneEmpreinte !== EMPREINTES[email]) echec(401, "Ancien mot de passe incorrect");
      if (String(b.nouveauMotDePasse || "").trim().length < 8) echec(400, "Nouveau mot de passe : 8 caractères au minimum");
      EMPREINTES[email] = b.nouvelleEmpreinte;
      const tout = JSON.parse(localStorage.getItem(CLE_MOTS_DE_PASSE) || "{}");
      tout[email] = b.nouvelleEmpreinte;
      localStorage.setItem(CLE_MOTS_DE_PASSE, JSON.stringify(tout));
      return { ok: true };
    }
    if (chemin === "/api/agent/identite") return { agent: agent() };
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
      if (["prete", "delivree"].includes(b.statut) && d.citoyenEmail) d.vuCitoyen = false;
      noter(d, b.statut, message, agent().nom);
      return fin(vueAgent(d));
    }
    echec(404, "Page introuvable");
  }

  window.fetch = async (adresse, options = {}) => {
    const u = new URL(adresse, "http://local");
    let statut = 200, data;
    try {
      const corps = options.body ? JSON.parse(options.body) : {};
      if (u.pathname === "/api/agent/connexion") corps.empreinte = await sha256(String(corps.motDePasse || "").trim());
      if (u.pathname === "/api/agent/motdepasse") {
        corps.ancienneEmpreinte = await sha256(String(corps.ancienMotDePasse || "").trim());
        corps.nouvelleEmpreinte = await sha256(String(corps.nouveauMotDePasse || "").trim());
      }
      if (["/api/compte/inscription", "/api/compte/connexion"].includes(u.pathname) && corps.motDePasse) corps.empreinteCitoyen = await sha256(String(corps.motDePasse).trim());
      data = traiter(u.pathname, u.searchParams, corps);
    }
    catch (e) { statut = e.code || 500; data = { erreur: e.message }; }
    return new Response(JSON.stringify(data), { status: statut, headers: { "content-type": "application/json" } });
  };
})();
