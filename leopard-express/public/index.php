<?php
declare(strict_types=1);

require __DIR__ . '/../src/db.php';
require __DIR__ . '/../src/helpers.php';
require __DIR__ . '/../src/actions.php';

date_default_timezone_set('Africa/Kinshasa');
session_start(['cookie_httponly' => true, 'cookie_samesite' => 'Strict', 'use_strict_mode' => true,
    'cookie_secure' => !empty($_SERVER['HTTPS']) || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https']);
header("Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'");
header('X-Content-Type-Options: nosniff');

if ($_SERVER['REQUEST_METHOD'] === 'POST') { traiter(post('action')); }

$page = is_string($_GET['p'] ?? null) ? $_GET['p'] : (moi() ? espace(moi()['role']) : 'accueil');

// Rafraîchissement en direct (notifications et statut).
if ($page === 'etat') {
    header('Content-Type: application/json');
    $u = moi();
    if (!$u) { http_response_code(401); exit('{}'); }
    $n = one('SELECT COUNT(*) n FROM notification WHERE client_id=? AND lue=0', [$u['id']])['n'];
    $numero = is_string($_GET['n'] ?? null) ? $_GET['n'] : '';
    $c = one('SELECT statut FROM commande WHERE numero=? AND client_id=?', [$numero, $u['id']]);
    exit(json_encode(['notifications' => $n, 'statut' => $c['statut'] ?? null]));
}

$client = ['accueil', 'commander', 'suivi', 'commande', 'notifications', 'service', 'profil'];
if (in_array($page, ['connexion', 'inscription'], true)) {
    if (moi()) redirect(espace(moi()['role']));
} elseif (in_array($page, $client, true)) {
    exiger('client');
} elseif ($page === 'gestion') {
    exiger('personnel');
} elseif ($page === 'missions') {
    exiger('livreur');
} else {
    http_response_code(404);
    $page = 'introuvable';
}

ob_start();
require __DIR__ . "/../src/pages/$page.php";
$contenu = ob_get_clean();
require __DIR__ . '/../src/layout.php';
