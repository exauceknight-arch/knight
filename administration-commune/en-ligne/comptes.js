"use strict";
fetch("/api/agent/identite").then((r) => r.ok ? r.json() : Promise.reject())
  .then((i) => { if (!i.agent.principal) location.href = "agent.html"; })
  .catch(() => { location.href = "agent.html"; });

const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
async function api(chemin, data) {
  const r = await fetch(chemin, data && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  const j = await r.json();
  if (!r.ok) throw new Error(j.erreur);
  return j;
}
async function charger() {
  const { agents } = await api("/api/admin/agents");
  document.getElementById("liste").innerHTML = `<div class="carte tableau"><table>
    <tr><th>Nom</th><th>E-mail</th><th>Service</th><th>État</th><th></th></tr>
    ${agents.map((a) => `<tr><td>${esc(a.nom)}${a.principal ? " (principal)" : ""}</td><td>${esc(a.email)}</td>
      <td>${esc(a.service)}</td><td>${a.actif ? "Actif" : "Désactivé"}</td>
      <td>${a.principal ? "" : `<button data-reset="${a.id}">Nouveau mot de passe</button>
        <button data-actif="${a.id}" data-vers="${a.actif ? 0 : 1}">${a.actif ? "Désactiver" : "Réactiver"}</button>`}</td></tr>`).join("")}
    </table></div>`;
  document.querySelectorAll("[data-reset]").forEach((b) => b.onclick = async () => {
    const r = await api("/api/admin/agents/motdepasse", { id: Number(b.dataset.reset) });
    alert(`Nouveau mot de passe pour ${r.email} :\n${r.motDePasse}\n\nNotez-le, il ne sera plus affiché.`);
  });
  document.querySelectorAll("[data-actif]").forEach((b) => b.onclick = async () => {
    await api("/api/admin/agents/actif", { id: Number(b.dataset.actif), actif: Number(b.dataset.vers) });
    charger();
  });
}
document.getElementById("nouveau").onsubmit = async (e) => {
  e.preventDefault();
  const zone = e.target.querySelector(".erreur");
  zone.textContent = "";
  try {
    const r = await api("/api/admin/agents", Object.fromEntries(new FormData(e.target)));
    alert(`Compte créé : ${r.email}\nMot de passe : ${r.motDePasse}\n\nNotez-le, il ne sera plus affiché.`);
    e.target.reset(); charger();
  } catch (ex) { zone.textContent = ex.message; }
};
charger().catch(() => {}); // absent de la démonstration en ligne (pas de vraie base de données)
