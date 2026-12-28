<?php
declare(strict_types=1);

function db(): PDO
{
    static $pdo = null;
    if ($pdo) return $pdo;
    $file = getenv('LEOPARD_DB') ?: __DIR__ . '/../data/leopard.sqlite';
    $pdo = new PDO('sqlite:' . $file, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000');
    migrate($pdo);
    return $pdo;
}

function migrate(PDO $pdo): void
{
    $pdo->exec(<<<'SQL'
    CREATE TABLE IF NOT EXISTS utilisateur(
      id INTEGER PRIMARY KEY, role TEXT NOT NULL DEFAULT 'client' CHECK(role IN('client','livreur','dg','informaticien','administrateur','receptionniste')),
      prenom TEXT NOT NULL, nom TEXT NOT NULL, telephone TEXT NOT NULL UNIQUE, email TEXT,
      mot_de_passe TEXT NOT NULL, actif INTEGER NOT NULL DEFAULT 1, cree_le INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS adresse(
      id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES utilisateur(id),
      libelle TEXT NOT NULL, commune TEXT NOT NULL, adresse TEXT NOT NULL, repere TEXT);
    CREATE TABLE IF NOT EXISTS tarif(code TEXT PRIMARY KEY, libelle TEXT NOT NULL, montant INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS commande(
      id INTEGER PRIMARY KEY, numero TEXT NOT NULL UNIQUE, client_id INTEGER NOT NULL REFERENCES utilisateur(id),
      demande TEXT NOT NULL, service TEXT NOT NULL, programmee_le TEXT,
      exp_nom TEXT NOT NULL, exp_tel TEXT NOT NULL, exp_commune TEXT NOT NULL, exp_adresse TEXT NOT NULL, exp_repere TEXT,
      dest_nom TEXT NOT NULL, dest_tel TEXT NOT NULL, dest_commune TEXT NOT NULL, dest_adresse TEXT NOT NULL, dest_repere TEXT,
      nature TEXT NOT NULL, quantite INTEGER NOT NULL, instructions TEXT,
      zone TEXT NOT NULL, prix_zone INTEGER NOT NULL, supplement INTEGER NOT NULL, total INTEGER NOT NULL,
      paiement TEXT NOT NULL DEFAULT 'a_payer', statut TEXT NOT NULL DEFAULT 'enregistree',
      livreur_id INTEGER REFERENCES utilisateur(id), creee_le INTEGER NOT NULL, jeton TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS suivi_statut(
      id INTEGER PRIMARY KEY, commande_id INTEGER NOT NULL REFERENCES commande(id),
      statut TEXT NOT NULL, note TEXT, horodatage INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS notification(
      id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES utilisateur(id),
      texte TEXT NOT NULL, lien TEXT NOT NULL, lue INTEGER NOT NULL DEFAULT 0, creee_le INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS reclamation(
      id INTEGER PRIMARY KEY, client_id INTEGER NOT NULL REFERENCES utilisateur(id),
      commande_id INTEGER NOT NULL REFERENCES commande(id), categorie TEXT NOT NULL, details TEXT NOT NULL,
      statut TEXT NOT NULL DEFAULT 'ouverte', reponse TEXT, creee_le INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS annonce(id INTEGER PRIMARY KEY, titre TEXT NOT NULL, contenu TEXT NOT NULL, creee_le INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS tentative(cle TEXT NOT NULL, horodatage INTEGER NOT NULL);
    SQL);
    // Grille indicative du cahier des charges (section 5). Les suppléments restent à 0 tant qu'ils ne sont pas fixés.
    $q = $pdo->prepare('INSERT OR IGNORE INTO tarif VALUES(?,?,?)');
    foreach ([['A', 'Zone A', 7000], ['B', 'Zone B', 8000], ['C', 'Zone C', 10000], ['D', 'Zone D', 12000], ['E', 'Zone E', 15000],
              ['ramassage', 'Ramassage', 5000], ['express', 'Supplément express', 0], ['urgent', 'Supplément urgent', 0]] as $t) {
        $q->execute($t);
    }
}
