<?php $err = static fn (string $k) => !empty($errors[$k]) ? '<p class="field-error" id="err-' . $k . '">' . $errors[$k] . '</p>' : ''; ?>
<section class="container page narrow">
  <h1>Inscription gratuite</h1>
  <p class="lead">Un compte unique pour tous les jeux Ludizy. Gratuit, sans jetons et sans engagement.</p>
  <?php include __DIR__ . '/_errors.php'; ?>
  <form method="post" action="/inscription/" class="form card-form" novalidate>
    <?= csrf_field() ?>
    <label>Pseudo <small>(3 à 20 caractères, visible par les autres joueurs)</small>
      <input name="username" value="<?= old('username') ?>" required minlength="3" maxlength="20" autocomplete="username" <?= !empty($errors['username']) ? 'aria-invalid="true" aria-describedby="err-username"' : '' ?>>
    </label><?= $err('username') ?>
    <label>Adresse e-mail <small>(jamais affichée publiquement)</small>
      <input type="email" name="email" value="<?= old('email') ?>" required maxlength="254" autocomplete="email" <?= !empty($errors['email']) ? 'aria-invalid="true"' : '' ?>>
    </label><?= $err('email') ?>
    <label>Mot de passe <small>(au moins <?= (int) config('security.password_min_length', 12) ?> caractères)</small>
      <input type="password" name="password" required minlength="<?= (int) config('security.password_min_length', 12) ?>" autocomplete="new-password">
    </label><?= $err('password') ?>
    <label>Confirmez le mot de passe
      <input type="password" name="password_confirm" required autocomplete="new-password">
    </label><?= $err('password_confirm') ?>
    <label>Date de naissance <small>(jamais affichée publiquement)</small>
      <input type="date" name="birthdate" value="<?= old('birthdate') ?>" required max="<?= date('Y-m-d') ?>">
    </label><?= $err('birthdate') ?>
    <fieldset>
      <legend>Votre niveau à la belote <small>(pour vous proposer des tables adaptées)</small></legend>
      <?php foreach (['debutant' => 'Débutant', 'intermediaire' => 'Intermédiaire', 'expert' => 'Expert'] as $v => $l): ?>
        <label class="radio"><input type="radio" name="level" value="<?= $v ?>" <?= old('level', 'debutant') === $v ? 'checked' : '' ?>> <?= $l ?></label>
      <?php endforeach; ?>
    </fieldset>
    <label class="check"><input type="checkbox" name="comfort" value="1"> Activer le mode confort (grandes cartes, textes agrandis)</label>
    <label class="check"><input type="checkbox" name="cgu" value="1" required> J'accepte les <a href="/cgu/" target="_blank">conditions d'utilisation</a> et la <a href="/charte/" target="_blank">charte de bonne conduite</a>.</label><?= $err('cgu') ?>
    <label class="check"><input type="checkbox" name="marketing" value="1"> J'accepte de recevoir les nouveautés de Ludizy par e-mail (facultatif, désinscription à tout moment).</label>
    <button class="btn btn-orange btn-lg btn-block" type="submit">Créer mon compte</button>
    <p class="muted center">Déjà inscrit ? <a href="/connexion/">Se connecter</a></p>
  </form>
</section>
