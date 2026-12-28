<?php
// Prépare un administrateur, un client et un livreur de démonstration, avec des mots de passe tirés au hasard.
declare(strict_types=1);
require __DIR__ . '/../src/db.php';
require __DIR__ . '/../src/helpers.php';

foreach ([['administrateur', 'Admin', 'Démo', '+243810000001'], ['client', 'Client', 'Démo', '+243810000002'], ['livreur', 'Livreur', 'Démo', '+243810000003']] as [$role, $prenom, $nom, $tel]) {
    if (one('SELECT 1 FROM utilisateur WHERE telephone=?', [$tel])) { echo "$role : existe déjà ($tel)\n"; continue; }
    // Hébergement d'essai : DEMO_MDP garde le même mot de passe après un redémarrage (il n'est alors pas affiché).
    $choisi = (string) getenv('DEMO_MDP');
    $mdp = strlen($choisi) >= 8 ? $choisi : bin2hex(random_bytes(5));
    run('INSERT INTO utilisateur(role,prenom,nom,telephone,mot_de_passe,cree_le) VALUES(?,?,?,?,?,?)',
        [$role, $prenom, $nom, $tel, password_hash($mdp, PASSWORD_DEFAULT), time()]);
    echo "$role : $tel / " . ($mdp === $choisi ? '(mot de passe DEMO_MDP)' : $mdp) . "\n";
}
