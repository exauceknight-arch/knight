<div class="porte">
  <div class="vitrine">
    <img src="assets/logo.png" alt="Logo Léopard Express" width="360" height="162">
    <h1>Rejoignez-<b>nous</b></h1>
    <p>Un compte suffit pour envoyer et suivre vos colis.</p>
  </div>
  <form method="post" class="carte boite">
    <?= champ_csrf() ?><input type="hidden" name="action" value="inscription">
    <div class="row g-2"><div class="col"><input class="form-control" name="prenom" placeholder="Prénom" required></div>
    <div class="col"><input class="form-control" name="nom" placeholder="Nom" required></div></div>
    <input class="form-control" name="telephone" type="tel" placeholder="Numéro de téléphone (08…)" required>
    <input class="form-control" name="email" type="email" placeholder="E-mail (facultatif)">
    <input class="form-control" name="mot_de_passe" type="password" minlength="8" placeholder="Mot de passe (8 caractères au moins)" required autocomplete="new-password">
    <button class="btn btn-orange btn-lg">S'inscrire</button>
    <a class="text-center" href="<?= url('connexion') ?>">J'ai déjà un compte</a>
  </form>
</div>
