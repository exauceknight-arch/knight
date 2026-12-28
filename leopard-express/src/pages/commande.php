<?php $u = moi();
$c = one("SELECT c.*, l.prenom || ' ' || l.nom livreur_nom, l.telephone livreur_tel FROM commande c LEFT JOIN utilisateur l ON l.id=c.livreur_id WHERE c.numero=? AND c.client_id=?",
    [is_string($_GET['n'] ?? null) ? $_GET['n'] : '', $u['id']]);
if (!$c) { echo '<div class="carte text-center">Commande introuvable.</div>'; return; }
$histo = all('SELECT * FROM suivi_statut WHERE commande_id=? ORDER BY id DESC', [$c['id']]); ?>
<div class="carte" data-suivi="<?= e($c['numero']) ?>" data-statut="<?= e($c['statut']) ?>">
  <div class="d-flex justify-content-between align-items-center flex-wrap gap-2"><h4 class="m-0"><?= e($c['numero']) ?></h4><?= badge($c['statut']) ?></div>
  <div class="trajet"><span><i class="bi bi-circle-fill"></i><?= e($c['exp_commune']) ?></span><i class="bi bi-arrow-right"></i><span><i class="bi bi-geo-alt-fill"></i><?= e($c['dest_commune']) ?></span></div>
  <p class="small text-secondary mb-0">La page se met à jour toute seule.</p>
</div>
<?php if ($c['livreur_nom'] && !in_array($c['statut'], ['livree', 'annulee'], true)): ?>
<div class="carte d-flex align-items-center gap-2"><span class="avatar noir"><i class="bi bi-person-fill"></i></span><div class="flex-grow-1"><b><?= e($c['livreur_nom']) ?></b><div class="small text-secondary">Votre livreur · <?= e($c['livreur_tel']) ?></div></div><a class="btn btn-orange" href="tel:<?= e($c['livreur_tel']) ?>"><i class="bi bi-telephone-fill"></i> Appeler</a></div>
<?php endif ?>
<div class="carte"><h6>Historique</h6><ul class="ligne">
  <?php foreach ($histo as $h): ?><li><i class="bi <?= STATUTS[$h['statut']][1] ?>"></i><div><b><?= e(STATUTS[$h['statut']][0]) ?></b><small><?= date('d/m/Y H:i', (int) $h['horodatage']) ?></small><?= $h['note'] ? '<div>' . e($h['note']) . '</div>' : '' ?></div></li><?php endforeach ?>
</ul></div>
<div class="carte"><h6>Détails</h6>
  <p class="mb-1"><b>Ramassage :</b> <?= e("{$c['exp_nom']} ({$c['exp_tel']}), {$c['exp_adresse']}, {$c['exp_commune']}") ?></p>
  <p class="mb-1"><b>Destinataire :</b> <?= e("{$c['dest_nom']} ({$c['dest_tel']}), {$c['dest_adresse']}, {$c['dest_commune']}") ?></p>
  <p class="mb-1"><b>Colis :</b> <?= e($c['nature']) ?> × <?= (int) $c['quantite'] ?></p>
  <p class="mb-0"><b>Prix :</b> <?= fc((int) $c['total']) ?> · <?= $c['paiement'] === 'a_payer' ? 'À payer en espèces' : 'Payé en espèces' ?></p>
</div>
