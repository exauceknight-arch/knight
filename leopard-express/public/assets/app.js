'use strict';
const form = document.getElementById('commande');
if (form) {
  const etapes = [...form.querySelectorAll('fieldset')];
  const tarifs = JSON.parse(form.dataset.tarifs);
  const fc = n => n.toLocaleString('fr-FR') + ' FC';
  const val = n => form.elements[n].value.trim();
  let i = 0;
  const prix = () => (val('demande') === 'ramassage' ? tarifs.ramassage : tarifs[val('zone')]) + (tarifs[val('service')] || 0);
  function montrer() {
    etapes.forEach((f, k) => f.hidden = k !== i);
    form.querySelectorAll('.etapes span').forEach((s, k) => s.classList.toggle('actif', k <= i));
    document.getElementById('retour').hidden = i === 0;
    document.getElementById('suivant').hidden = i === 3;
    document.getElementById('envoyer').hidden = i !== 3;
    if (i === 3) {
      const lignes = [['Demande', val('demande')], ['Ramassage', `${val('exp_nom')}, ${val('exp_adresse')}, ${val('exp_commune')}`],
        ['Destinataire', `${val('dest_nom')}, ${val('dest_adresse')}, ${val('dest_commune')}`],
        ['Colis', `${val('nature')} × ${val('quantite')}`], ['Service', form.elements.service.selectedOptions[0].text], ['Zone', val('zone')]];
      document.getElementById('recap').replaceChildren(...lignes.flatMap(([t, v]) => {
        const dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = t; dd.textContent = v; return [dt, dd];
      }));
      document.getElementById('total').textContent = fc(prix());
    }
  }
  const valide = () => [...etapes[i].querySelectorAll('input,select,textarea')].every(c => c.reportValidity());
  document.getElementById('suivant').onclick = () => { if (valide()) { i++; montrer(); scrollTo(0, 0); } };
  document.getElementById('retour').onclick = () => { i--; montrer(); };
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && i < 3 && e.target.tagName === 'INPUT') { e.preventDefault(); document.getElementById('suivant').click(); }
  });
  form.elements.service.onchange = () => {
    const p = val('service') === 'programme';
    document.getElementById('quand').hidden = !p;
    form.elements.programmee_le.required = p;
  };
  form.querySelectorAll('[data-favori]').forEach(s => s.onchange = () => {
    const o = s.selectedOptions[0], p = s.dataset.favori;
    if (!o.value && !o.dataset.a) return;
    form.elements[p + '_commune'].value = o.dataset.c;
    form.elements[p + '_adresse'].value = o.dataset.a;
    form.elements[p + '_repere'].value = o.dataset.r;
  });
  form.onsubmit = () => { document.getElementById('envoyer').disabled = true; };
  montrer();
}

// Mise à jour en direct : pastille des notifications et statut de la commande ouverte.
const pastille = document.getElementById('nb');
if (pastille) {
  const suivi = document.querySelector('[data-suivi]');
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const r = await fetch('index.php?p=etat&n=' + encodeURIComponent(suivi?.dataset.suivi || ''));
      if (!r.ok) return;
      const d = await r.json();
      pastille.textContent = d.notifications;
      pastille.hidden = !d.notifications;
      if (suivi && d.statut && d.statut !== suivi.dataset.statut) location.reload();
    } catch { /* connexion faible : on réessaie au prochain tour */ }
  }, 5000);
}
