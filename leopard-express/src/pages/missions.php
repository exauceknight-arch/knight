<?php $u = moi();
$liste = all("SELECT * FROM commande WHERE livreur_id=? ORDER BY statut IN('livree','annulee'), id DESC LIMIT 50", [$u['id']]); ?>
<div class="missions">
<h4><i class="bi bi-truck text-orange me-2"></i>Mes missions</h4>
<?php foreach ($liste as $c): $suite = array_intersect(SUITE[$c['statut']], ETAPES_LIVREUR); ?>
<div class="carte">
  <div class="d-flex justify-content-between flex-wrap gap-2"><b><?= e($c['numero']) ?></b><?= badge($c['statut']) ?></div>
  <div class="trajet"><span><i class="bi bi-circle-fill"></i><?= e($c['exp_commune']) ?></span><i class="bi bi-arrow-right"></i><span><i class="bi bi-geo-alt-fill"></i><?= e($c['dest_commune']) ?></span></div>
  <?php foreach (['exp' => 'Ramassage', 'dest' => 'Livraison'] as $p => $titre): ?>
  <div class="d-flex align-items-center gap-2 mb-2"><div class="flex-grow-1 small"><b><?= $titre ?></b> — <?= e($c[$p . '_nom']) ?><br><?= e($c[$p . '_adresse'] . ($c[$p . '_repere'] ? ' (' . $c[$p . '_repere'] . ')' : '')) ?><br><?= e($c[$p . '_tel']) ?></div>
    <a class="rond" href="tel:<?= e($c[$p . '_tel']) ?>" title="Appeler"><i class="bi bi-telephone-fill"></i></a></div>
  <?php endforeach ?>
  <div class="small mb-2"><?= e($c['nature']) ?> × <?= (int) $c['quantite'] ?><?= $c['instructions'] ? ' — ' . e($c['instructions']) : '' ?></div>
  <div class="prix"><span><?= $c['paiement'] === 'a_payer' ? 'À encaisser' : 'Encaissé' ?></span><b><?= fc((int) $c['total']) ?></b></div>
  <?php if ($suite || ($c['statut'] === 'livree' && $c['paiement'] === 'a_payer')): ?>
  <form method="post" class="d-grid gap-2 mt-2"><?= champ_csrf() ?><input type="hidden" name="action" value="mission"><input type="hidden" name="numero" value="<?= e($c['numero']) ?>">
    <?php if (in_array('incident', $suite, true)): ?><input class="form-control" name="note" placeholder="Remarque (en cas d'incident)"><?php endif ?>
    <?php foreach ($suite as $s): ?><button class="btn btn-lg <?= $s === 'incident' ? 'btn-outline-danger' : 'btn-orange' ?>" name="statut" value="<?= $s ?>"><?= e(STATUTS[$s][0]) ?></button><?php endforeach ?>
    <?php if ($c['statut'] === 'livree'): ?><button class="btn btn-lg btn-success" name="statut" value="encaisse">Espèces reçues</button><?php endif ?>
  </form>
  <?php endif ?>
</div>
<?php endforeach; if (!$liste) echo '<div class="carte text-secondary">Aucune mission pour le moment.</div>'; ?>
</div>
