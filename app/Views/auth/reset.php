<section class="container page narrow">
  <h1>Choisir un nouveau mot de passe</h1>
  <form method="post" action="/nouveau-mot-de-passe/" class="form card-form">
    <?= csrf_field() ?>
    <input type="hidden" name="jeton" value="<?= e($token) ?>">
    <label>Nouveau mot de passe <small>(au moins <?= (int) config('security.password_min_length', 12) ?> caractères)</small><input type="password" name="password" required autocomplete="new-password"></label>
    <?php if (!empty($errors['password'])): ?><p class="field-error"><?= $errors['password'] ?></p><?php endif; ?>
    <label>Confirmez le mot de passe<input type="password" name="password_confirm" required autocomplete="new-password"></label>
    <?php if (!empty($errors['password_confirm'])): ?><p class="field-error"><?= $errors['password_confirm'] ?></p><?php endif; ?>
    <button class="btn btn-orange btn-block" type="submit">Enregistrer</button>
  </form>
</section>
