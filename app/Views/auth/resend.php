<section class="container page narrow">
  <h1>Recevoir un nouveau lien de confirmation</h1>
  <?php if ($sent): ?>
    <div class="alert alert-success" role="status">Si un compte en attente correspond à cette adresse, un nouveau lien vient d'être envoyé.</div>
  <?php endif; ?>
  <form method="post" action="/inscription/renvoyer/" class="form card-form">
    <?= csrf_field() ?>
    <label>Adresse e-mail utilisée à l'inscription<input type="email" name="email" required value="<?= e($_SESSION['pending_email'] ?? '') ?>" autocomplete="email"></label>
    <button class="btn btn-orange btn-block" type="submit">Envoyer un nouveau lien</button>
  </form>
</section>
