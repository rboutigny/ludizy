<?php /** Accueil (§04) : maquette validée, compteurs réels uniquement. */ ?>
<section class="hero">
  <div class="container hero-inner">
    <div class="hero-text">
      <h1>Vos jeux de cartes préférés <span>en ligne et entre amis</span></h1>
      <p class="lead">La belote pour commencer, puis la coinche, le tarot, le bridge… Jouez gratuitement, seul contre des robots ou avec d'autres joueurs, sans rien installer.</p>
      <div class="hero-cta">
        <a class="btn btn-orange btn-lg" href="/jeux/belote/contre-ordinateur/">▶ Jouer maintenant</a>
        <?php if (!$user): ?><a class="btn btn-ghost btn-lg" href="/inscription/">Créer mon compte gratuit</a><?php endif; ?>
      </div>
      <ul class="trust">
        <li><span aria-hidden="true">✓</span> Parties gratuites et illimitées, sans jetons</li>
        <li><span aria-hidden="true">✓</span> Jeu équitable : chaque distribution est vérifiable</li>
        <li><span aria-hidden="true">✓</span> Mode confort : grandes cartes, textes agrandis</li>
      </ul>
    </div>
    <div class="hero-cards" aria-hidden="true">
      <div class="big-card red" style="--r:-14deg;--x:-120px">V<span>♥</span></div>
      <div class="big-card red" style="--r:-4deg;--x:-40px">D<span>♦</span></div>
      <div class="big-card" style="--r:6deg;--x:40px">R<span>♣</span></div>
      <div class="big-card" style="--r:16deg;--x:120px">A<span>♠</span></div>
    </div>
  </div>
</section>

<div class="container home-grid">
  <section aria-labelledby="choisir">
    <h2 id="choisir" class="section-title"><span aria-hidden="true">🂡</span> Choisissez votre jeu</h2>
    <div class="games-grid">
      <?php foreach ($games as $g) include __DIR__ . '/partials-game-card.php'; ?>
    </div>
  </section>

  <aside class="side">
    <div class="panel">
      <h2 class="panel-title">En ce moment</h2>
      <?php if ($live): ?>
        <p class="live"><span class="dot" aria-hidden="true"></span> <strong><?= (int) $live['connected'] ?></strong> joueur<?= $live['connected'] > 1 ? 's' : '' ?> connecté<?= $live['connected'] > 1 ? 's' : '' ?></p>
        <p><strong><?= (int) $live['tablesPlaying'] ?></strong> table<?= $live['tablesPlaying'] > 1 ? 's' : '' ?> en cours · <strong><?= (int) $live['tablesWaiting'] ?></strong> en attente de joueurs</p>
      <?php endif; ?>
      <?php if ($members > 0): ?><p><strong><?= (int) $members ?></strong> membre<?= $members > 1 ? 's' : '' ?> inscrit<?= $members > 1 ? 's' : '' ?></p><?php endif; ?>
      <p class="muted">Personne en ligne ? Des robots clairement identifiés complètent votre table : vous pouvez toujours jouer.</p>
      <a class="btn btn-violet btn-block" href="/jeux/belote/salon/">Voir les tables</a>
    </div>
    <div class="panel">
      <h2 class="panel-title">Tournois et clubs</h2>
      <p class="muted">Les tournois, les clubs et le défi du jour arrivent prochainement. Aucun tournoi n'est encore organisé.</p>
    </div>
  </aside>
</div>

<section class="container advantages" aria-label="Avantages">
  <div><span aria-hidden="true">🎮</span><p>Jouez gratuitement, sans engagement ni jetons</p></div>
  <div><span aria-hidden="true">👥</span><p>Affrontez des joueurs de votre niveau</p></div>
  <div><span aria-hidden="true">🤖</span><p>Entraînez-vous contre des robots</p></div>
  <div><span aria-hidden="true">🔗</span><p>Invitez vos amis avec un simple lien</p></div>
  <div><span aria-hidden="true">📊</span><p>Suivez vos statistiques</p></div>
  <div><span aria-hidden="true">🔍</span><p>Vérifiez chaque distribution</p></div>
</section>

<section class="container seo-text">
  <h2>La belote gratuite en ligne, comme au club</h2>
  <p>Ludizy retrouve l'esprit du club de cartes : une partie de belote se lance en quelques secondes, sur ordinateur, tablette ou smartphone, sans téléchargement. Débutant ou joueur confirmé, choisissez une table à votre niveau, entraînez-vous contre l'ordinateur ou créez une table privée et envoyez le lien à vos amis.</p>
  <p>Ici, pas de jetons à acheter ni de nombre de parties limité. Aucun argent n'est misé et rien ne se gagne, à part le plaisir de jouer. Pour être sûrs que personne ne triche, chaque donne est accompagnée d'une <a href="/jeu-equitable/">preuve de distribution</a> que chacun peut vérifier.</p>
  <p>Nouveau à la belote ? Lisez nos <a href="/jeux/belote/regles/">règles de la belote expliquées simplement</a>.</p>
</section>
