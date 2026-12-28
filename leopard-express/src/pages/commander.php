<?php $u = moi();
$m = ['demande' => ($_GET['demande'] ?? '') === 'ramassage' ? 'ramassage' : 'livraison', 'exp_nom' => $u['prenom'] . ' ' . $u['nom'], 'exp_tel' => $u['telephone']];
if (is_string($_GET['encore'] ?? null)) $m = (one('SELECT * FROM commande WHERE numero=? AND client_id=?', [$_GET['encore'], $u['id']]) ?? []) + $m;
$v = fn(string $k) => e($m[$k] ?? '');
$adresses = all('SELECT * FROM adresse WHERE client_id=?', [$u['id']]);
$communes = function (string $nom) use ($m) {
    echo "<select class=\"form-select\" name=\"$nom\" required><option value=\"\">Commune…</option>";
    foreach (COMMUNES as $c) echo '<option' . (($m[$nom] ?? '') === $c ? ' selected' : '') . '>' . e($c) . '</option>';
    echo '</select>';
}; ?>
<form method="post" id="commande" class="carte" data-tarifs="<?= e(json_encode(tarifs())) ?>">
  <?= champ_csrf() ?><input type="hidden" name="action" value="commander"><input type="hidden" name="jeton" value="<?= bin2hex(random_bytes(16)) ?>">
  <h4>Nouvelle demande</h4>
  <div class="etapes"><span class="actif">1. Ramassage</span><span>2. Destinataire</span><span>3. Colis</span><span>4. Récapitulatif</span></div>

  <fieldset>
    <div class="btn-group w-100" role="group" aria-label="Type de demande">
      <?php foreach (['livraison' => 'Livraison', 'ramassage' => 'Ramassage'] as $k => $l): ?>
      <input type="radio" class="btn-check" name="demande" id="d_<?= $k ?>" value="<?= $k ?>" <?= $m['demande'] === $k ? 'checked' : '' ?>><label class="btn btn-outline-orange" for="d_<?= $k ?>"><?= $l ?></label>
      <?php endforeach ?>
    </div>
    <?php if ($adresses): ?><select class="form-select" data-favori="exp"><option value="">Utiliser une adresse favorite…</option><?php foreach ($adresses as $a): ?><option data-c="<?= e($a['commune']) ?>" data-a="<?= e($a['adresse']) ?>" data-r="<?= e($a['repere']) ?>"><?= e($a['libelle']) ?></option><?php endforeach ?></select><?php endif ?>
    <input class="form-control" name="exp_nom" value="<?= $v('exp_nom') ?>" placeholder="Nom de l'expéditeur" required>
    <input class="form-control" name="exp_tel" type="tel" value="<?= $v('exp_tel') ?>" placeholder="Téléphone de l'expéditeur" required>
    <?php $communes('exp_commune') ?>
    <input class="form-control" name="exp_adresse" value="<?= $v('exp_adresse') ?>" placeholder="Adresse complète, quartier" required>
    <input class="form-control" name="exp_repere" value="<?= $v('exp_repere') ?>" placeholder="Point de repère">
  </fieldset>
  <fieldset>
    <input class="form-control" name="dest_nom" value="<?= $v('dest_nom') ?>" placeholder="Nom du destinataire" required>
    <input class="form-control" name="dest_tel" type="tel" value="<?= $v('dest_tel') ?>" placeholder="Téléphone du destinataire" required>
    <?php $communes('dest_commune') ?>
    <input class="form-control" name="dest_adresse" value="<?= $v('dest_adresse') ?>" placeholder="Adresse complète, quartier" required>
    <input class="form-control" name="dest_repere" value="<?= $v('dest_repere') ?>" placeholder="Point de repère">
    <label class="form-label mb-0">Zone tarifaire <small class="text-secondary">(confirmée par Leopard Express)</small>
      <select class="form-select" name="zone" required><?php foreach (['A', 'B', 'C', 'D', 'E'] as $z): ?><option value="<?= $z ?>" <?= ($m['zone'] ?? '') === $z ? 'selected' : '' ?>>Zone <?= $z ?> — <?= fc((int) tarifs()[$z]) ?></option><?php endforeach ?></select></label>
  </fieldset>
  <fieldset>
    <input class="form-control" name="nature" value="<?= $v('nature') ?>" placeholder="Nature et description du colis" required>
    <label class="form-label mb-0">Nombre de colis<input class="form-control" name="quantite" type="number" min="1" max="100" value="<?= e($m['quantite'] ?? 1) ?>" required></label>
    <label class="form-label mb-0">Type de service<select class="form-select" name="service"><?php foreach (SERVICES as $k => $l): ?><option value="<?= $k ?>"><?= $l ?></option><?php endforeach ?></select></label>
    <label class="form-label mb-0" id="quand" hidden>Date et heure souhaitées<input class="form-control" type="datetime-local" name="programmee_le"></label>
    <textarea class="form-control" name="instructions" rows="2" placeholder="Instructions particulières"><?= $v('instructions') ?></textarea>
  </fieldset>
  <fieldset>
    <dl class="recap" id="recap"></dl>
    <div class="prix"><span>Prix total</span><b id="total">—</b></div>
    <p class="small text-secondary mb-0">Paiement en espèces. Mobile money (M-Pesa, Orange Money, Airtel Money) : bientôt.</p>
    <label class="form-check"><input class="form-check-input" type="checkbox" name="confirme" value="1" required> <span class="form-check-label">Je confirme la commande et le prix affiché.</span></label>
  </fieldset>

  <div class="d-flex justify-content-between mt-3">
    <button type="button" class="btn btn-light" id="retour">Retour</button>
    <button type="button" class="btn btn-orange" id="suivant">Continuer <i class="bi bi-arrow-right"></i></button>
    <button class="btn btn-orange" id="envoyer"><i class="bi bi-send-fill"></i> Confirmer la commande</button>
  </div>
</form>
