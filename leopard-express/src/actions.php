<?php
declare(strict_types=1);

/** Traite les formulaires (POST). Chaque action se termine par une redirection. */
function traiter(string $action): void
{
    if (!hash_equals(csrf(), post('csrf'))) { http_response_code(400); exit('Formulaire expiré : rechargez la page.'); }

    if ($action === 'inscription') {
        $tel = telephone(post('telephone'));
        $mdp = post('mot_de_passe', 100);
        if (!$tel || post('prenom') === '' || post('nom') === '' || strlen($mdp) < 8) {
            flash('Remplissez le prénom, le nom, un numéro valide et un mot de passe d’au moins 8 caractères.', 'danger');
            redirect('inscription');
        }
        if (one('SELECT 1 FROM utilisateur WHERE telephone=?', [$tel])) {
            flash('Ce numéro a déjà un compte. Connectez-vous.', 'warning');
            redirect('connexion');
        }
        run('INSERT INTO utilisateur(prenom,nom,telephone,email,mot_de_passe,cree_le) VALUES(?,?,?,?,?,?)',
            [post('prenom'), post('nom'), $tel, post('email'), password_hash($mdp, PASSWORD_DEFAULT), time()]);
        session_regenerate_id(true);
        $_SESSION['uid'] = (int) db()->lastInsertId();
        flash('Bienvenue chez Leopard Express !');
        redirect('accueil');
    }
    if ($action === 'connexion') {
        $tel = telephone(post('telephone'));
        $cle = $tel . '|' . ($_SERVER['REMOTE_ADDR'] ?? '');
        run('DELETE FROM tentative WHERE horodatage < ?', [time() - 900]);
        if (one('SELECT COUNT(*) n FROM tentative WHERE cle=?', [$cle])['n'] >= 10) {
            flash('Trop de tentatives. Réessayez dans 15 minutes.', 'danger');
            redirect('connexion');
        }
        $u = one('SELECT * FROM utilisateur WHERE telephone=?', [$tel]);
        if (!$u || !$u['actif'] || !password_verify(post('mot_de_passe', 100), $u['mot_de_passe'])) {
            run('INSERT INTO tentative VALUES(?,?)', [$cle, time()]);
            flash('Numéro ou mot de passe incorrect.', 'danger');
            redirect('connexion');
        }
        session_regenerate_id(true);
        $_SESSION['uid'] = $u['id'];
        redirect(espace($u['role']));
    }
    if ($action === 'deconnexion') { $_SESSION = []; session_destroy(); header('Location: ' . url('connexion')); exit; }

    if ($action === 'commander') {
        $u = exiger('client');
        $f = [];
        foreach (['demande', 'service', 'programmee_le', 'exp_nom', 'exp_tel', 'exp_commune', 'exp_adresse', 'exp_repere',
                  'dest_nom', 'dest_tel', 'dest_commune', 'dest_adresse', 'dest_repere', 'nature', 'instructions', 'zone', 'jeton'] as $k) {
            $f[$k] = post($k, 300);
        }
        $f['quantite'] = max(1, min(100, (int) post('quantite')));
        $f['exp_tel'] = telephone($f['exp_tel']);
        $f['dest_tel'] = telephone($f['dest_tel']);
        $requis = ['exp_nom', 'exp_tel', 'exp_adresse', 'dest_nom', 'dest_tel', 'dest_adresse', 'nature', 'jeton'];
        $ok = !array_filter($requis, fn($k) => $f[$k] === '')
            && in_array($f['demande'], ['livraison', 'ramassage'], true) && isset(SERVICES[$f['service']])
            && in_array($f['zone'], ['A', 'B', 'C', 'D', 'E'], true)
            && in_array($f['exp_commune'], COMMUNES, true) && in_array($f['dest_commune'], COMMUNES, true)
            && ($f['service'] !== 'programme' || $f['programmee_le'] !== '') && post('confirme') === '1';
        if (!$ok) { flash('Certaines informations manquent ou sont invalides.', 'danger'); redirect('commander'); }
        // Le jeton évite la double commande (double clic, renvoi après coupure).
        $deja = one('SELECT numero FROM commande WHERE jeton=? AND client_id=?', [$f['jeton'], $u['id']]);
        if ($deja) redirect('commande', ['n' => $deja['numero']]);
        $p = calculer($f['demande'], $f['zone'], $f['service']);
        $numero = 'LE-' . strtoupper(bin2hex(random_bytes(4)));
        $f += ['numero' => $numero, 'client_id' => $u['id'], 'prix_zone' => $p['base'], 'supplement' => $p['supplement'], 'total' => $p['total'], 'creee_le' => time()];
        $cols = array_keys($f);
        run('INSERT INTO commande(' . implode(',', $cols) . ') VALUES(:' . implode(',:', $cols) . ')', $f);
        changer_statut(one('SELECT * FROM commande WHERE numero=?', [$numero]), 'enregistree');
        flash("Commande $numero enregistrée.");
        redirect('commande', ['n' => $numero]);
    }
    if ($action === 'reclamer') {
        $u = exiger('client');
        $c = one('SELECT * FROM commande WHERE numero=? AND client_id=?', [post('numero'), $u['id']]);
        if (!$c || !in_array(post('categorie'), CATEGORIES, true) || post('details', 1000) === '') {
            flash('Choisissez une commande, une catégorie et décrivez le problème.', 'danger');
        } else {
            run('INSERT INTO reclamation(client_id,commande_id,categorie,details,creee_le) VALUES(?,?,?,?,?)',
                [$u['id'], $c['id'], post('categorie'), post('details', 1000), time()]);
            flash('Réclamation envoyée au service client.');
        }
        redirect('service');
    }
    if ($action === 'adresse') {
        $u = exiger('client');
        if (post('libelle') !== '' && post('adresse') !== '' && in_array(post('commune'), COMMUNES, true)) {
            run('INSERT INTO adresse(client_id,libelle,commune,adresse,repere) VALUES(?,?,?,?,?)',
                [$u['id'], post('libelle'), post('commune'), post('adresse'), post('repere')]);
            flash('Adresse ajoutée.');
        }
        redirect('profil');
    }
    if ($action === 'adresse_supprimer') {
        run('DELETE FROM adresse WHERE id=? AND client_id=?', [(int) post('id'), exiger('client')['id']]);
        redirect('profil');
    }

    if ($action === 'mission') {
        $u = exiger('livreur');
        $c = one('SELECT * FROM commande WHERE numero=? AND livreur_id=?', [post('numero'), $u['id']]);
        $s = post('statut');
        if ($c && in_array($s, SUITE[$c['statut']], true) && in_array($s, ETAPES_LIVREUR, true)) changer_statut($c, $s, post('note'));
        if ($c && $s === 'encaisse' && $c['statut'] === 'livree') run("UPDATE commande SET paiement='especes_recues' WHERE id=?", [$c['id']]);
        redirect('missions');
    }

    // Actions réservées à l'espace administrateur.
    $u = exiger('personnel');
    if (in_array($action, ['compte', 'compte_etat', 'tarifs'], true) && !in_array($u['role'], DIRECTION, true)) {
        http_response_code(403);
        exit('Action réservée à la direction.');
    }
    if ($action === 'statut') {
        $c = one('SELECT * FROM commande WHERE numero=?', [post('numero')]);
        $s = post('statut');
        if ($c && in_array($s, SUITE[$c['statut']], true)) {
            if ($s === 'affectee') {
                $l = one("SELECT id FROM utilisateur WHERE id=? AND role='livreur' AND actif=1", [(int) post('livreur')]);
                if (!$l) { flash('Choisissez un livreur.', 'danger'); redirect('gestion'); }
                run('UPDATE commande SET livreur_id=? WHERE id=?', [$l['id'], $c['id']]);
            }
            changer_statut($c, $s, post('note'));
            flash($c['numero'] . ' : ' . STATUTS[$s][0]);
        }
        redirect('gestion');
    }
    if ($action === 'encaisser') {
        run("UPDATE commande SET paiement='especes_recues' WHERE numero=? AND statut='livree'", [post('numero')]);
        redirect('gestion');
    }
    if ($action === 'compte') {
        $tel = telephone(post('telephone'));
        $role = post('role');
        $mdp = post('mot_de_passe', 100);
        if (!$tel || post('prenom') === '' || post('nom') === '' || strlen($mdp) < 8 || !(isset(PERSONNEL[$role]) || $role === 'livreur')) {
            flash('Compte non créé : vérifiez le nom, le numéro, le rôle et le mot de passe (8 caractères au moins).', 'danger');
        } elseif (one('SELECT 1 FROM utilisateur WHERE telephone=?', [$tel])) {
            flash('Ce numéro a déjà un compte.', 'warning');
        } else {
            run('INSERT INTO utilisateur(role,prenom,nom,telephone,mot_de_passe,cree_le) VALUES(?,?,?,?,?,?)',
                [$role, post('prenom'), post('nom'), $tel, password_hash($mdp, PASSWORD_DEFAULT), time()]);
            flash('Compte créé.');
        }
    }
    if ($action === 'compte_etat' && (int) post('id') !== (int) $u['id']) {
        run("UPDATE utilisateur SET actif=1-actif WHERE id=? AND role<>'client'", [(int) post('id')]);
    }
    if ($action === 'annonce' && post('titre') !== '' && post('contenu', 600) !== '') {
        run('INSERT INTO annonce(titre,contenu,creee_le) VALUES(?,?,?)', [post('titre'), post('contenu', 600), time()]);
    }
    if ($action === 'tarifs') {
        foreach (array_keys(tarifs()) as $code) {
            if (ctype_digit(post("t_$code"))) run('UPDATE tarif SET montant=? WHERE code=?', [(int) post("t_$code"), $code]);
        }
        flash('Grille tarifaire mise à jour.');
    }
    if ($action === 'repondre' && post('reponse', 1000) !== '') {
        $r = one('SELECT * FROM reclamation WHERE id=?', [(int) post('id')]);
        if ($r) {
            run("UPDATE reclamation SET reponse=?, statut='traitee' WHERE id=?", [post('reponse', 1000), $r['id']]);
            run('INSERT INTO notification(client_id,texte,lien,creee_le) VALUES(?,?,?,?)',
                [$r['client_id'], 'Le service client a répondu à votre réclamation.', url('service'), time()]);
        }
    }
    redirect('gestion');
}
