<?php
$u = moi();
$estClient = $u && $u['role'] === 'client';
$nb = $estClient ? one('SELECT COUNT(*) n FROM notification WHERE client_id=? AND lue=0', [$u['id']])['n'] : 0;
$onglets = ['accueil' => ['Accueil', 'bi-house-door-fill'], 'commander' => ['Commander', 'bi-plus-square-fill'],
    'suivi' => ['Suivi', 'bi-truck'], 'profil' => ['Profil', 'bi-person-circle']];
$initiales = $u ? mb_strtoupper(mb_substr($u['prenom'], 0, 1) . mb_substr($u['nom'], 0, 1)) : '';
?><!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#000000">
<title>Leopard Express</title>
<link rel="icon" href="assets/icone.png">
<link rel="stylesheet" href="assets/bootstrap.min.css">
<link rel="stylesheet" href="assets/bootstrap-icons.min.css">
<link rel="stylesheet" href="assets/app.css">
</head>
<body class="<?= $u ? 'connecte' : 'invite' ?>">
<?php if ($u): ?>
<header class="barre">
  <a class="marque" href="<?= url(espace($u['role'])) ?>"><img src="assets/logo.png" alt="" width="89" height="40"><span>Leopard <b>Express</b></span></a>
  <?php if ($estClient): ?>
  <form class="recherche" method="get"><input type="hidden" name="p" value="suivi"><i class="bi bi-search"></i><input name="q" placeholder="Numéro de suivi, destinataire…" aria-label="Rechercher"></form>
  <nav class="onglets">
    <?php foreach ($onglets as $k => [$l, $i]): ?>
    <a href="<?= url($k) ?>" class="<?= $page === $k ? 'actif' : '' ?>" title="<?= $l ?>"><i class="bi <?= $i ?>"></i><span><?= $l ?></span></a>
    <?php endforeach ?>
  </nav>
  <?php endif ?>
  <div class="outils">
    <?php if (!$estClient): ?><span class="role"><?= e($u['prenom'] . ' · ' . (PERSONNEL[$u['role']] ?? 'Livreur')) ?></span><?php endif ?>
    <?php if ($estClient): ?>
    <a class="rond" href="<?= url('service') ?>" title="Service client"><i class="bi bi-headset"></i></a>
    <a class="rond" href="<?= url('notifications') ?>" title="Notifications"><i class="bi bi-bell-fill"></i><em id="nb" <?= $nb ? '' : 'hidden' ?>><?= $nb ?></em></a>
    <?php endif ?>
    <form method="post"><?= champ_csrf() ?><button class="rond" name="action" value="deconnexion" title="Déconnexion"><i class="bi bi-box-arrow-right"></i></button></form>
  </div>
</header>
<?php endif ?>
<div class="messages">
  <?php foreach ($_SESSION['flash'] ?? [] as [$t, $m]): ?>
  <div class="alert alert-<?= $t ?> alert-dismissible shadow fade show"><?= e($m) ?><button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Fermer"></button></div>
  <?php endforeach; unset($_SESSION['flash']) ?>
</div>
<main class="<?= $estClient ? 'trois' : 'large' ?>">
<?php if ($estClient): ?>
  <aside class="gauche">
    <a href="<?= url('profil') ?>"><span class="avatar"><?= e($initiales) ?></span><?= e($u['prenom'] . ' ' . $u['nom']) ?></a>
    <a href="<?= url('commander') ?>"><i class="bi bi-send-fill"></i>Commander une livraison</a>
    <a href="<?= url('commander', ['demande' => 'ramassage']) ?>"><i class="bi bi-box-seam-fill"></i>Demander un ramassage</a>
    <a href="<?= url('suivi') ?>"><i class="bi bi-geo-alt-fill"></i>Suivre une commande</a>
    <a href="<?= url('suivi', ['f' => 'livrees']) ?>"><i class="bi bi-clock-history"></i>Dernières livraisons</a>
    <a href="<?= url('service') ?>"><i class="bi bi-headset"></i>Service client</a>
    <p>Leopard Express — La confiance en mouvement.</p>
  </aside>
  <section class="centre"><?= $contenu ?></section>
  <aside class="droite">
    <div class="carte">
      <h6><i class="bi bi-megaphone-fill text-orange me-2"></i>Annonces</h6>
      <?php $annonces = all('SELECT * FROM annonce ORDER BY id DESC LIMIT 3');
      foreach ($annonces as $a): ?><div class="annonce"><strong><?= e($a['titre']) ?></strong><p><?= e($a['contenu']) ?></p></div><?php endforeach;
      if (!$annonces) echo '<p class="text-secondary small mb-0">Aucune annonce pour le moment.</p>'; ?>
    </div>
    <div class="carte">
      <h6><i class="bi bi-cash-stack text-orange me-2"></i>Tarifs indicatifs</h6>
      <?php foreach (all("SELECT * FROM tarif WHERE montant>0") as $t): ?>
      <div class="d-flex justify-content-between small py-1"><span><?= e($t['libelle']) ?></span><b><?= fc((int) $t['montant']) ?></b></div>
      <?php endforeach ?>
    </div>
  </aside>
<?php else: ?>
  <?= $contenu ?>
<?php endif ?>
</main>
<script src="assets/bootstrap.bundle.min.js"></script>
<script src="assets/app.js"></script>
</body>
</html>
