<section class="container page narrow center">
  <div class="big-icon" aria-hidden="true">✉️</div>
  <h1>Plus qu'une étape !</h1>
  <p class="lead">Nous avons envoyé un e-mail <?= $email ? 'à <strong>' . e($email) . '</strong>' : '' ?>. Cliquez sur le bouton « Confirmer mon adresse » qu'il contient pour activer votre compte.</p>
  <p class="muted">Rien reçu après quelques minutes ? Regardez dans le dossier « Courrier indésirable » ou « Spam ».</p>
  <p><a class="btn btn-outline-dark" href="/inscription/renvoyer/">Recevoir un nouveau lien</a> <a class="btn btn-orange" href="/jeux/belote/contre-ordinateur/">En attendant, jouer contre l'ordinateur</a></p>
</section>
