<div class="porte">
  <div class="vitrine">
    <img src="assets/logo.png" alt="Logo Leopard Express" width="360" height="162">
    <h1>Leopard <b>Express</b></h1>
    <p>Commandez, payez et suivez vos livraisons à Kinshasa. La confiance en mouvement.</p>
  </div>
  <form method="post" class="carte boite">
    <?= champ_csrf() ?><input type="hidden" name="action" value="connexion">
    <input class="form-control form-control-lg" name="telephone" type="tel" placeholder="Numéro de téléphone (08…)" required autocomplete="username">
    <input class="form-control form-control-lg" name="mot_de_passe" type="password" placeholder="Mot de passe" required autocomplete="current-password">
    <button class="btn btn-orange btn-lg">Se connecter</button>
    <hr>
    <a class="btn btn-noir btn-lg" href="<?= url('inscription') ?>">Créer un compte</a>
  </form>
</div>
