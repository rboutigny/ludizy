<?php
/** Carte d'un jeu du catalogue. Variable : $g (ligne de la table games). */
$icons = ['belote' => ['V♥', 'D♠', 'R♦'], 'coinche' => ['A♣', '10♥', 'V♦'], 'tarot' => ['21', '1', 'Ex'], 'bridge' => ['A♠', 'R♥', 'D♣'],
    'poker' => ['A♠', 'A♥', 'R♣'], 'rami' => ['3♥', '4♥', '5♥'], 'solitaire' => ['A♠', '2♠', '3♠'], 'echecs' => ['♔', '♞', '♜'], 'dames' => ['⛀', '⛂', '⛀'], 'yams' => ['⚄', '⚅', '⚂']];
$available = $g['status'] === 'available';
$href = $available ? '/jeux/' . $g['slug'] . '/' : null;
?>
<article class="game-card <?= $g['family'] === 'societe' ? 'wood' : 'felt' ?> <?= $available ? '' : 'soon' ?>">
  <div class="game-art" aria-hidden="true">
    <?php foreach ($icons[$g['slug']] ?? ['♠', '♥', '♦'] as $i => $ic): ?><span class="mini <?= preg_match('/[♥♦]/u', $ic) ? 'red' : '' ?>" style="--i:<?= $i ?>"><?= e($ic) ?></span><?php endforeach; ?>
  </div>
  <h3><?= e($g['name']) ?></h3>
  <?php if ($available): ?>
    <a class="btn btn-violet" href="<?= e($href) ?>">▶ Jouer</a>
  <?php else: ?>
    <span class="badge-soon">Prochainement</span>
  <?php endif; ?>
</article>
