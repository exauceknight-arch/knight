<?php $u = moi();
$liste = all('SELECT * FROM notification WHERE client_id=? ORDER BY id DESC LIMIT 50', [$u['id']]);
run('UPDATE notification SET lue=1 WHERE client_id=?', [$u['id']]); ?>
<div class="carte"><h4>Notifications</h4>
<?php foreach ($liste as $n): ?><a class="notif <?= $n['lue'] ? '' : 'neuve' ?>" href="<?= e($n['lien']) ?>"><span class="avatar"><i class="bi bi-bell-fill"></i></span><span><?= e($n['texte']) ?><small><?= quand((int) $n['creee_le']) ?></small></span></a><?php endforeach;
if (!$liste) echo '<p class="text-secondary mb-0">Rien de nouveau.</p>'; ?>
</div>
