<?php
$commandes = all("SELECT c.*, l.prenom || ' ' || l.nom livreur_nom FROM commande c LEFT JOIN utilisateur l ON l.id=c.livreur_id ORDER BY c.id DESC LIMIT 100");
$livreurs = all("SELECT id, prenom || ' ' || nom AS nom, telephone FROM utilisateur WHERE role='livreur' AND actif=1 ORDER BY nom");
$direction = in_array(moi()['role'], DIRECTION, true);
$comptes = all("SELECT * FROM utilisateur WHERE role<>'client' ORDER BY role, nom");
$rec = all("SELECT r.*, c.numero FROM reclamation r JOIN commande c ON c.id=r.commande_id WHERE r.statut='ouverte' ORDER BY r.id");
$s = one("SELECT COALESCE(SUM(statut='enregistree'),0) nouvelles, COALESCE(SUM(statut NOT IN('enregistree','livree','annulee')),0) actives,
    COALESCE(SUM(statut='livree'),0) livrees, COALESCE(SUM(CASE WHEN paiement='especes_recues' THEN total END),0) caisse FROM commande"); ?>
<div class="gestion">
<div class="stats"><div class="s1"><b><?= (int) $s['nouvelles'] ?></b>à confirmer</div><div class="s2"><b><?= (int) $s['actives'] ?></b>en cours</div><div class="s3"><b><?= (int) $s['livrees'] ?></b>livrées</div><div class="s4"><b><?= fc((int) $s['caisse']) ?></b>encaissé</div></div>
<div class="row g-3">
<div class="col-lg-8">
<?php foreach ($commandes as $c): ?>
  <div class="carte">
    <div class="d-flex justify-content-between flex-wrap gap-2"><b><?= e($c['numero']) ?></b><?= badge($c['statut']) ?></div>
    <div class="small"><?= e("{$c['exp_nom']} ({$c['exp_commune']}) → {$c['dest_nom']} ({$c['dest_commune']}) · Zone {$c['zone']} · ") . fc((int) $c['total']) ?><?= $c['livreur_nom'] ? ' · ' . e($c['livreur_nom']) : '' ?></div>
    <?php if (SUITE[$c['statut']]): ?>
    <form method="post" class="d-flex flex-wrap gap-2 mt-2"><?= champ_csrf() ?><input type="hidden" name="action" value="statut"><input type="hidden" name="numero" value="<?= e($c['numero']) ?>">
      <?php if (in_array('affectee', SUITE[$c['statut']], true)): ?><select class="form-select form-select-sm w-auto" name="livreur" aria-label="Livreur"><option value="">Livreur…</option><?php foreach ($livreurs as $l): ?><option value="<?= (int) $l['id'] ?>"><?= e($l['nom']) ?></option><?php endforeach ?></select><?php endif ?>
      <?php foreach (SUITE[$c['statut']] as $i => $n): ?><button class="btn btn-sm <?= $i ? 'btn-outline-secondary' : 'btn-orange' ?>" name="statut" value="<?= $n ?>"><?= e(STATUTS[$n][0]) ?></button><?php endforeach ?>
    </form>
    <?php elseif ($c['statut'] === 'livree' && $c['paiement'] === 'a_payer'): ?>
    <form method="post" class="mt-2"><?= champ_csrf() ?><input type="hidden" name="numero" value="<?= e($c['numero']) ?>"><button class="btn btn-sm btn-success" name="action" value="encaisser">Espèces reçues</button></form>
    <?php endif ?>
  </div>
<?php endforeach; if (!$commandes) echo '<div class="carte text-secondary">Aucune commande reçue.</div>'; ?>
</div>
<div class="col-lg-4">
  <?php if ($direction): ?>
  <div class="carte"><h6>Comptes de l'entreprise</h6>
    <?php foreach ($comptes as $k): ?><form method="post" class="d-flex align-items-center gap-2 small mb-2"><?= champ_csrf() ?><input type="hidden" name="id" value="<?= (int) $k['id'] ?>">
      <span class="flex-grow-1 <?= $k['actif'] ? '' : 'text-decoration-line-through text-secondary' ?>"><b><?= e($k['prenom'] . ' ' . $k['nom']) ?></b><br><?= e((PERSONNEL[$k['role']] ?? 'Livreur') . ' · ' . $k['telephone']) ?></span>
      <?php if ((int) $k['id'] !== (int) moi()['id']): ?><button class="btn btn-sm btn-light" name="action" value="compte_etat"><?= $k['actif'] ? 'Désactiver' : 'Réactiver' ?></button><?php endif ?></form><?php endforeach ?>
    <form method="post" class="d-grid gap-2 mt-3"><?= champ_csrf() ?><input type="hidden" name="action" value="compte">
      <select class="form-select" name="role" aria-label="Rôle"><option value="livreur">Livreur</option><?php foreach (PERSONNEL as $r => $n): ?><option value="<?= $r ?>"><?= e($n) ?></option><?php endforeach ?></select>
      <input class="form-control" name="prenom" placeholder="Prénom" required><input class="form-control" name="nom" placeholder="Nom" required>
      <input class="form-control" name="telephone" type="tel" placeholder="Téléphone" required>
      <input class="form-control" name="mot_de_passe" type="password" minlength="8" placeholder="Mot de passe provisoire" required autocomplete="new-password">
      <button class="btn btn-noir">Créer le compte</button></form>
  </div>
  <?php endif ?>
  <?php foreach ($rec as $r): ?><form method="post" class="carte d-grid gap-2"><?= champ_csrf() ?><input type="hidden" name="action" value="repondre"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
    <h6><?= e($r['categorie'] . ' · ' . $r['numero']) ?></h6><p class="small mb-0"><?= e($r['details']) ?></p><textarea class="form-control" name="reponse" placeholder="Réponse" required></textarea><button class="btn btn-orange">Répondre</button></form><?php endforeach ?>
  <form method="post" class="carte d-grid gap-2"><?= champ_csrf() ?><input type="hidden" name="action" value="annonce"><h6>Publier une annonce</h6>
    <input class="form-control" name="titre" placeholder="Titre" required><textarea class="form-control" name="contenu" placeholder="Message" required></textarea><button class="btn btn-noir">Publier</button></form>
  <?php if ($direction): ?>
  <form method="post" class="carte d-grid gap-2"><?= champ_csrf() ?><input type="hidden" name="action" value="tarifs"><h6>Grille tarifaire (FC)</h6>
    <?php foreach (all('SELECT * FROM tarif') as $t): ?><label class="input-group input-group-sm"><span class="input-group-text w-50"><?= e($t['libelle']) ?></span><input class="form-control" type="number" min="0" name="t_<?= e($t['code']) ?>" value="<?= (int) $t['montant'] ?>"></label><?php endforeach ?>
    <button class="btn btn-noir">Enregistrer</button></form>
  <?php endif ?>
</div></div></div>
