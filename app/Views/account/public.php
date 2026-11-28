<?php $avatars = \Ludizy\Controllers\AccountController::AVATARS; ?>
<section class="container page">
  <div class="profile-head">
    <span class="avatar-lg" aria-hidden="true"><?= $avatars[$player['avatar']] ?? '♣' ?></span>
    <div>
      <h1><?= e($player['username']) ?></h1>
      <p class="muted">Niveau déclaré : <?= e(level_label($player['level_declared'])) ?> · Membre depuis <?= e((new DateTimeImmutable($player['created_at']))->format('m/Y')) ?></p>
    </div>
  </div>
  <div class="panel">
    <h2>Statistiques</h2>
    <?php if (!$player['show_stats']): ?><p class="muted">Ce joueur a choisi de ne pas afficher ses statistiques.</p><?php else: include __DIR__ . '/_stats.php'; endif; ?>
  </div>
</section>
