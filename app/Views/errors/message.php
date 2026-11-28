<section class="container page narrow">
  <h1><?= e($title) ?></h1>
  <p class="lead"><?= e($message) ?></p>
  <p>
    <?php if (!empty($action)): ?><a class="btn btn-orange" href="<?= e($action[0]) ?>"><?= e($action[1]) ?></a><?php endif; ?>
    <a class="btn btn-outline-dark" href="/">Retour à l'accueil</a>
  </p>
</section>
