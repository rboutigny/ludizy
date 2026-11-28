<?php /** Tableau de statistiques. Variable : $stats. */ ?>
<?php if (!$stats): ?>
  <p class="muted">Aucune partie terminée pour l'instant.</p>
<?php else: ?>
<table class="table-simple">
  <thead><tr><th>Jeu</th><th>Type</th><th>Parties</th><th>Victoires</th><th>Réussite</th><th>Meilleure série</th><th>Capots</th><th>Abandons</th></tr></thead>
  <tbody>
  <?php foreach ($stats as $s): ?>
    <tr><td><?= e($s['name']) ?></td><td><?= $s['mode'] === 'training' ? 'Entraînement' : 'Contre des joueurs' ?></td><td><?= (int) $s['played'] ?></td><td><?= (int) $s['won'] ?></td>
      <td><?= $s['played'] ? round(100 * $s['won'] / $s['played']) : 0 ?> %</td><td><?= (int) $s['best_streak'] ?></td><td><?= (int) $s['capots'] ?></td><td><?= (int) $s['abandoned'] ?></td></tr>
  <?php endforeach; ?>
  </tbody>
</table>
<?php endif; ?>
