<section class="container page">
  <h1>Tous les jeux</h1>
  <p class="lead">La belote est ouverte. Les autres jeux arrivent progressivement : ils sont annoncés ici dès qu'ils sont prêts.</p>
  <div class="games-grid">
    <?php foreach ($games as $g) include dirname(__DIR__) . '/partials-game-card.php'; ?>
  </div>
</section>
