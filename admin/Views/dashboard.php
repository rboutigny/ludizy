<section class="container page">
  <h1>Administration</h1>
  <div class="kpi-grid">
    <?php if ($live): ?>
      <div class="kpi"><strong><?= (int) $live['connected'] ?></strong><span>Connectés au jeu</span></div>
      <div class="kpi"><strong><?= (int) $live['tablesPlaying'] ?></strong><span>Tables en cours</span></div>
    <?php else: ?>
      <div class="kpi warn"><strong>!</strong><span>Serveur de jeu injoignable</span></div>
    <?php endif; ?>
    <?php foreach ($kpi as $label => $n): ?><div class="kpi"><strong><?= (int) $n ?></strong><span><?= e($label) ?></span></div><?php endforeach; ?>
  </div>
  <div class="account-grid">
    <div class="panel">
      <h2>Signalements ouverts</h2>
      <?php if (!$reports): ?><p class="muted">Aucun.</p><?php else: ?>
      <table class="table-simple"><thead><tr><th>Date</th><th>Par</th><th>Contre</th><th>Motif</th><th>Commentaire</th></tr></thead><tbody>
      <?php foreach ($reports as $r): ?><tr><td><?= e($r['created_at']) ?></td><td><?= e($r['reporter'] ?? '—') ?></td><td><?= e($r['target'] ?? '—') ?></td><td><?= e($r['reason']) ?></td><td><?= e($r['comment'] ?? '') ?></td></tr><?php endforeach; ?>
      </tbody></table><?php endif; ?>
    </div>
    <div class="panel">
      <h2>Dernières inscriptions</h2>
      <table class="table-simple"><thead><tr><th>Pseudo</th><th>Statut</th><th>Date</th></tr></thead><tbody>
      <?php foreach ($latest as $u): ?><tr><td><?= e($u['username']) ?></td><td><?= e($u['status']) ?></td><td><?= e($u['created_at']) ?></td></tr><?php endforeach; ?>
      </tbody></table>
    </div>
  </div>
  <p class="muted">Prochaines rubriques : membres, sanctions, parties, robots, preuves d'équité, contenus. Double authentification administrateur à mettre en place avant l'ouverture.</p>
</section>
