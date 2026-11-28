<section class="container page narrow">
  <h1>Connexion</h1>
  <?php include __DIR__ . '/_errors.php'; ?>
  <form method="post" action="/connexion/" class="form card-form">
    <?= csrf_field() ?>
    <input type="hidden" name="retour" value="<?= e($retour) ?>">
    <label>Pseudo ou adresse e-mail<input name="login" value="<?= old('login') ?>" required autocomplete="username"></label>
    <label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label>
    <label class="check"><input type="checkbox" name="remember" value="1"> Rester connecté sur cet appareil</label>
    <button class="btn btn-orange btn-lg btn-block" type="submit">Se connecter</button>
    <p class="center"><a href="/mot-de-passe-oublie/">Mot de passe oublié ?</a></p>
    <p class="muted center">Pas encore de compte ? <a href="/inscription/">Inscription gratuite</a></p>
  </form>
</section>
