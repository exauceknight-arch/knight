<?php $u = moi();
$commandes = all('SELECT * FROM commande WHERE client_id=? ORDER BY id DESC LIMIT 5', [$u['id']]); ?>
<div class="histoires">
  <a href="<?= url('commander') ?>" class="h1x"><i class="bi bi-send-fill"></i><span>Commander une livraison</span></a>
  <a href="<?= url('commander', ['demande' => 'ramassage']) ?>" class="h2x"><i class="bi bi-box-seam-fill"></i><span>Demander un ramassage</span></a>
  <a href="<?= url('suivi') ?>" class="h3x"><i class="bi bi-geo-alt-fill"></i><span>Suivre un colis</span></a>
  <a href="<?= url('service') ?>" class="h4x"><i class="bi bi-headset"></i><span>Service client</span></a>
</div>
<div class="carte">
  <div class="d-flex gap-2"><span class="avatar"><?= e(mb_strtoupper(mb_substr($u['prenom'], 0, 1) . mb_substr($u['nom'], 0, 1))) ?></span>
    <a class="compositeur" href="<?= url('commander') ?>">Bonjour <?= e($u['prenom']) ?>, qu'envoyez-vous aujourd'hui ?</a></div>
</div>
<?php if (!$commandes): ?><div class="carte text-center py-4"><i class="bi bi-box2 display-4 text-orange"></i><p class="mt-2">Vos livraisons apparaîtront ici.</p><a class="btn btn-orange" href="<?= url('commander') ?>">Passer ma première commande</a></div><?php endif;
foreach ($commandes as $c) require __DIR__ . '/_carte_commande.php';
