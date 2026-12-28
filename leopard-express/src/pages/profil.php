<?php $u = moi();
$adresses = all('SELECT * FROM adresse WHERE client_id=?', [$u['id']]);
$s = one("SELECT COUNT(*) n, COALESCE(SUM(statut='livree'),0) l FROM commande WHERE client_id=?", [$u['id']]); ?>
<div class="carte profil p-0"><div class="couverture"></div>
  <div class="text-center pb-3"><span class="avatar geant"><?= e(mb_strtoupper(mb_substr($u['prenom'], 0, 1) . mb_substr($u['nom'], 0, 1))) ?></span>
  <h4><?= e($u['prenom'] . ' ' . $u['nom']) ?></h4><p class="text-secondary mb-1"><?= e($u['telephone']) ?><?= $u['email'] ? ' · ' . e($u['email']) : '' ?></p>
  <b><?= (int) $s['n'] ?></b> commandes · <b><?= (int) $s['l'] ?></b> livrées</div></div>
<div class="carte"><h6>Adresses favorites</h6>
<?php foreach ($adresses as $a): ?><form method="post" class="d-flex gap-2 align-items-center mb-2"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int) $a['id'] ?>"><i class="bi bi-geo-alt-fill text-orange"></i><span class="flex-grow-1"><b><?= e($a['libelle']) ?></b> — <?= e($a['adresse'] . ', ' . $a['commune']) ?></span><button class="btn btn-sm btn-light" name="action" value="adresse_supprimer" aria-label="Supprimer"><i class="bi bi-trash"></i></button></form><?php endforeach ?>
<form method="post" class="d-grid gap-2"><?= champ_csrf() ?><input type="hidden" name="action" value="adresse">
  <input class="form-control" name="libelle" placeholder="Nom (Maison, Boutique…)" required>
  <select class="form-select" name="commune" required><option value="">Commune…</option><?php foreach (COMMUNES as $c): ?><option><?= e($c) ?></option><?php endforeach ?></select>
  <input class="form-control" name="adresse" placeholder="Adresse" required><input class="form-control" name="repere" placeholder="Point de repère">
  <button class="btn btn-orange">Ajouter l'adresse</button></form></div>
