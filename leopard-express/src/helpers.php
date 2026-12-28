<?php
declare(strict_types=1);

const STATUTS = [
    'enregistree' => ['Commande enregistrée', 'bi-receipt', 'secondary'],
    'confirmee' => ['Commande confirmée', 'bi-check2-circle', 'primary'],
    'affectee' => ['Livreur affecté', 'bi-person-check', 'primary'],
    'ramassage' => ['Ramassage en cours', 'bi-geo-alt', 'warning'],
    'recupere' => ['Colis récupéré', 'bi-box-seam', 'warning'],
    'en_cours' => ['En cours de livraison', 'bi-truck', 'warning'],
    'livree' => ['Livrée', 'bi-check-circle-fill', 'success'],
    'incident' => ['Échec ou incident de livraison', 'bi-exclamation-triangle', 'danger'],
    'annulee' => ['Commande annulée', 'bi-x-circle', 'dark'],
];
/** Passages autorisés : le personnel ne peut pas sauter d'étape. */
const SUITE = [
    'enregistree' => ['confirmee', 'annulee'],
    'confirmee' => ['affectee', 'annulee'],
    'affectee' => ['ramassage', 'annulee'],
    'ramassage' => ['recupere', 'incident'],
    'recupere' => ['en_cours', 'incident'],
    'en_cours' => ['livree', 'incident'],
    'incident' => ['en_cours', 'annulee'],
    'livree' => [], 'annulee' => [],
];
/** Rôles qui ont accès à l'espace administrateur. Les autres n'ont que leur espace normal. */
const PERSONNEL = ['dg' => 'Directeur général', 'informaticien' => 'Informaticien', 'administrateur' => 'Administrateur', 'receptionniste' => 'Réceptionniste'];
/** Parmi eux, ceux qui gèrent les comptes et les tarifs. */
const DIRECTION = ['dg', 'informaticien', 'administrateur'];
/** Étapes qu'un livreur peut enregistrer lui-même. */
const ETAPES_LIVREUR = ['ramassage', 'recupere', 'en_cours', 'livree', 'incident'];
function espace(string $role): string { return isset(PERSONNEL[$role]) ? 'gestion' : ($role === 'livreur' ? 'missions' : 'accueil'); }
const SERVICES = ['standard' => 'Standard', 'express' => 'Express', 'urgent' => 'Urgent', 'programme' => 'Programmé'];
const CATEGORIES = ['Retard', 'Colis endommagé', 'Colis perdu', "Erreur d'adresse", 'Paiement', 'Autre'];
const COMMUNES = ['Bandalungwa', 'Barumbu', 'Bumbu', 'Gombe', 'Kalamu', 'Kasa-Vubu', 'Kimbanseke', 'Kinshasa', 'Kintambo', 'Kisenso',
    'Lemba', 'Limete', 'Lingwala', 'Makala', 'Maluku', 'Masina', 'Matete', 'Mont-Ngafula', "N'djili", "N'sele", 'Ngaba', 'Ngaliema', 'Ngiri-Ngiri', 'Selembao'];

function e(mixed $v): string { return htmlspecialchars((string) $v, ENT_QUOTES, 'UTF-8'); }
function fc(int $n): string { return number_format($n, 0, ',', ' ') . ' FC'; }
function url(string $page, array $q = []): string { return 'index.php?' . http_build_query(['p' => $page] + $q); }
function redirect(string $page, array $q = []): never { header('Location: ' . url($page, $q)); exit; }
function flash(string $msg, string $type = 'success'): void { $_SESSION['flash'][] = [$type, $msg]; }
function csrf(): string { return $_SESSION['csrf'] ??= bin2hex(random_bytes(16)); }
function champ_csrf(): string { return '<input type="hidden" name="csrf" value="' . csrf() . '">'; }
function post(string $k, int $max = 200): string
{
    $v = $_POST[$k] ?? '';
    return is_string($v) ? mb_substr(trim($v), 0, $max) : '';
}

function all(string $sql, array $p = []): array { $q = db()->prepare($sql); $q->execute($p); return $q->fetchAll(); }
function one(string $sql, array $p = []): ?array { return all($sql, $p)[0] ?? null; }
function run(string $sql, array $p = []): void { db()->prepare($sql)->execute($p); }

function moi(): ?array
{
    static $u = false;
    if ($u === false) $u = isset($_SESSION['uid']) ? one('SELECT * FROM utilisateur WHERE id=? AND actif=1', [$_SESSION['uid']]) : null;
    return $u;
}
/** $role : 'client', 'livreur' ou 'personnel' (les quatre rôles d'administration). */
function exiger(string $role): array
{
    $u = moi() ?? redirect('connexion');
    if ($role === 'personnel' ? !isset(PERSONNEL[$u['role']]) : $u['role'] !== $role) redirect(espace($u['role']));
    return $u;
}
/** Numéro au format +243XXXXXXXXX, ou chaîne vide s'il est invalide. */
function telephone(string $t): string
{
    $t = preg_replace('/[^\d+]/', '', $t);
    if (preg_match('/^0\d{9}$/', $t)) return '+243' . substr($t, 1);
    return preg_match('/^\+\d{9,15}$/', $t) ? $t : '';
}
function tarifs(): array { return array_column(all('SELECT code,montant FROM tarif'), 'montant', 'code'); }

/** Le prix est toujours calculé ici, jamais repris du navigateur. */
function calculer(string $demande, string $zone, string $service): array
{
    $t = tarifs();
    $base = $demande === 'ramassage' ? $t['ramassage'] : $t[$zone];
    $sup = $t[$service] ?? 0;
    return ['base' => $base, 'supplement' => $sup, 'total' => $base + $sup];
}
function quand(int $t): string
{
    $d = time() - $t;
    if ($d < 60) return "à l'instant";
    if ($d < 3600) return 'il y a ' . intdiv($d, 60) . ' min';
    if ($d < 86400) return 'il y a ' . intdiv($d, 3600) . ' h';
    return date('d/m/Y à H:i', $t);
}
function changer_statut(array $c, string $statut, string $note = ''): void
{
    run('UPDATE commande SET statut=? WHERE id=?', [$statut, $c['id']]);
    run('INSERT INTO suivi_statut(commande_id,statut,note,horodatage) VALUES(?,?,?,?)', [$c['id'], $statut, $note, time()]);
    run('INSERT INTO notification(client_id,texte,lien,creee_le) VALUES(?,?,?,?)',
        [$c['client_id'], $c['numero'] . ' : ' . STATUTS[$statut][0], url('commande', ['n' => $c['numero']]), time()]);
}
function badge(string $s): string
{
    [$l, $i, $c] = STATUTS[$s];
    return "<span class=\"badge rounded-pill text-bg-$c\"><i class=\"bi $i me-1\"></i>" . e($l) . '</span>';
}
