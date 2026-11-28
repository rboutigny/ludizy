<section class="container page">
  <h1>Classement de la belote</h1>
  <p class="lead">Parties entre joueurs humains uniquement (l'entraînement contre l'ordinateur n'est pas compté). Classement général par nombre de victoires.</p>
  <?php if (!$ranking): ?>
    <p class="panel">Le classement s'affichera dès les premières parties terminées entre joueurs.</p>
  <?php else: ?>
  <table class="table-simple ranking">
    <thead><tr><th>#</th><th>Joueur</th><th>Victoires</th><th>Parties</th><th>Réussite</th><th>Meilleure série</th></tr></thead>
    <tbody>
    <?php foreach ($ranking as $i => $r): ?>
      <tr><td><?= $i + 1 ?></td><td><a href="/joueur/<?= e(rawurlencode($r['username'])) ?>/"><?= e($r['username']) ?></a></td><td><?= (int) $r['won'] ?></td><td><?= (int) $r['played'] ?></td><td><?= (int) $r['rate'] ?> %</td><td><?= (int) $r['best_streak'] ?></td></tr>
    <?php endforeach; ?>
    </tbody>
  </table>
  <?php endif; ?>
  <p class="muted">Classements de la semaine, du mois et de l'année : prochainement.</p>
</section>
