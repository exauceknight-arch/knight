<?php /** @var array $c */ $etapes = ['enregistree', 'confirmee', 'affectee', 'ramassage', 'recupere', 'en_cours', 'livree'];
$rang = array_search($c['statut'], $etapes, true); ?>
<article class="carte post">
  <div class="d-flex align-items-center gap-2 mb-2">
    <span class="avatar noir"><i class="bi <?= STATUTS[$c['statut']][1] ?>"></i></span>
    <div class="flex-grow-1"><a class="fw-bold text-dark text-decoration-none" href="<?= url('commande', ['n' => $c['numero']]) ?>"><?= e($c['numero']) ?></a>
      <div class="small text-secondary"><?= quand((int) $c['creee_le']) ?> · <?= e(SERVICES[$c['service']]) ?></div></div>
    <?= badge($c['statut']) ?>
  </div>
  <div class="trajet"><span><i class="bi bi-circle-fill"></i><?= e($c['exp_commune']) ?></span><i class="bi bi-arrow-right"></i><span><i class="bi bi-geo-alt-fill"></i><?= e($c['dest_commune']) ?></span></div>
  <div class="small mb-2"><?= e($c['nature']) ?> · <?= (int) $c['quantite'] ?> colis · pour <?= e($c['dest_nom']) ?></div>
  <?php if ($rang !== false): ?><div class="progress mb-2" role="progressbar" aria-label="Avancement"><div class="progress-bar" style="width:<?= round(($rang + 1) / count($etapes) * 100) ?>%"></div></div><?php endif ?>
  <div class="actions">
    <a href="<?= url('commande', ['n' => $c['numero']]) ?>"><i class="bi bi-eye"></i>Suivre</a>
    <a href="<?= url('commander', ['encore' => $c['numero']]) ?>"><i class="bi bi-arrow-repeat"></i>Commander à nouveau</a>
    <a href="<?= url('service', ['n' => $c['numero']]) ?>"><i class="bi bi-chat-dots"></i>Réclamer</a>
  </div>
</article>
