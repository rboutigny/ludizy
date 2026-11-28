<section class="container page narrow">
  <h1>Mot de passe oublié</h1>
  <?php if ($sent): ?>
    <div class="alert alert-success" role="status">Si un compte correspond à cette adresse, vous allez recevoir un e-mail pour choisir un nouveau mot de passe. Le lien est valable une heure.</div>
  <?php else: ?>
    <p class="lead">Indiquez votre adresse e-mail : nous vous enverrons un lien pour choisir un nouveau mot de passe.</p>
  <?php endif; ?>
  <form method="post" action="/mot-de-passe-oublie/" class="form card-form">
    <?= csrf_field() ?>
    <label>Adresse e-mail<input type="email" name="email" required autocomplete="email"></label>
    <button class="btn btn-orange btn-block" type="submit">Recevoir le lien</button>
  </form>
</section>
