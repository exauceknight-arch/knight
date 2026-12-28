<?php $u = moi();
$tel = getenv('LEOPARD_TEL') ?: '';
$commandes = all('SELECT numero FROM commande WHERE client_id=? ORDER BY id DESC', [$u['id']]);
$rec = all('SELECT r.*, c.numero FROM reclamation r JOIN commande c ON c.id=r.commande_id WHERE r.client_id=? ORDER BY r.id DESC', [$u['id']]); ?>
<div class="carte"><h4>Service client</h4>
<?php if ($tel): ?><div class="d-flex gap-2"><a class="btn btn-orange flex-fill" href="tel:<?= e($tel) ?>"><i class="bi bi-telephone-fill"></i> Appeler</a><a class="btn btn-success flex-fill" href="https://wa.me/<?= e(preg_replace('/\D/', '', $tel)) ?>" rel="noopener" target="_blank"><i class="bi bi-whatsapp"></i> WhatsApp</a></div>
<?php else: ?><p class="text-secondary mb-0"><i class="bi bi-telephone"></i> Le numéro d'appel et WhatsApp sera affiché dès que l'entreprise l'aura fourni.</p><?php endif ?></div>
<form method="post" class="carte d-grid gap-2"><?= champ_csrf() ?><input type="hidden" name="action" value="reclamer">
  <h6>Faire une réclamation</h6>
  <select class="form-select" name="numero" required><option value="">Commande concernée…</option><?php foreach ($commandes as $c): ?><option <?= ($_GET['n'] ?? '') === $c['numero'] ? 'selected' : '' ?>><?= e($c['numero']) ?></option><?php endforeach ?></select>
  <select class="form-select" name="categorie" required><?php foreach (CATEGORIES as $c): ?><option><?= e($c) ?></option><?php endforeach ?></select>
  <textarea class="form-control" name="details" rows="3" placeholder="Décrivez le problème" required></textarea>
  <button class="btn btn-orange">Envoyer</button>
</form>
<?php foreach ($rec as $r): ?><div class="carte"><b><?= e($r['categorie']) ?></b> · <?= e($r['numero']) ?> <span class="badge <?= $r['reponse'] ? 'text-bg-success' : 'text-bg-secondary' ?>"><?= $r['reponse'] ? 'Traitée' : 'Ouverte' ?></span><p class="mb-1"><?= e($r['details']) ?></p><?php if ($r['reponse']): ?><div class="bulle"><?= e($r['reponse']) ?></div><?php endif ?></div><?php endforeach;
