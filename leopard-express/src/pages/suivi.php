<?php $u = moi();
$filtres = ['toutes' => 'Toutes', 'en_cours' => 'En cours', 'livrees' => 'Livrées', 'echec' => 'Annulées ou en échec'];
$f = isset($filtres[$_GET['f'] ?? '']) ? $_GET['f'] : 'toutes';
$q = is_string($_GET['q'] ?? null) ? trim($_GET['q']) : '';
$sql = 'SELECT * FROM commande WHERE client_id=?'; $p = [$u['id']];
$sql .= ['toutes' => '', 'livrees' => " AND statut='livree'", 'echec' => " AND statut IN('annulee','incident')",
    'en_cours' => " AND statut NOT IN('livree','annulee','incident')"][$f];
if ($q !== '') { $sql .= ' AND (numero LIKE ? OR dest_nom LIKE ?)'; array_push($p, "%$q%", "%$q%"); }
$liste = all($sql . ' ORDER BY id DESC', $p); ?>
<div class="carte pastilles"><?php foreach ($filtres as $k => $l): ?><a class="<?= $k === $f ? 'actif' : '' ?>" href="<?= url('suivi', ['f' => $k]) ?>"><?= $l ?></a><?php endforeach ?></div>
<?php if (!$liste) echo '<div class="carte text-center text-secondary">Aucune commande trouvée.</div>';
foreach ($liste as $c) require __DIR__ . '/_carte_commande.php';
