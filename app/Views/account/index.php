<?php $avatars = \Ludizy\Controllers\AccountController::AVATARS; ?>
<section class="container page">
  <h1>Mon compte</h1>
  <div class="account-grid">
    <div class="panel">
      <h2>Mes statistiques</h2>
      <?php include __DIR__ . '/_stats.php'; ?>
      <h3>Dernières parties</h3>
      <?php if (!$matches): ?><p class="muted">Aucune partie pour l'instant. <a href="/jeux/belote/">Jouer à la belote</a></p><?php else: ?>
      <ul class="matches">
        <?php foreach ($matches as $m): ?>
          <li><?= e((new DateTimeImmutable($m['started_at'] . ' UTC'))->setTimezone(new DateTimeZone('Europe/Paris'))->format('d/m/Y H:i')) ?> ·
            <?= $m['game_mode'] === 'training' ? 'Entraînement' : ($m['game_mode'] === 'private' ? 'Table privée' : 'Table publique') ?> ·
            <?= ['win' => '<strong class="ok">Victoire</strong>', 'loss' => 'Défaite', 'abandon' => 'Abandon'][$m['outcome']] ?? 'Interrompue' ?>
            <?php if ($m['score_team0'] !== null): ?>(<?= (int) ($m['team'] == 0 ? $m['score_team0'] : $m['score_team1']) ?> à <?= (int) ($m['team'] == 0 ? $m['score_team1'] : $m['score_team0']) ?>)<?php endif; ?></li>
        <?php endforeach; ?>
      </ul>
      <?php endif; ?>
      <p><a href="/joueur/<?= e(rawurlencode($user['username'])) ?>/">Voir mon profil public</a></p>
    </div>

    <form method="post" action="/mon-compte/profil/" class="panel form">
      <?= csrf_field() ?>
      <h2>Profil et préférences</h2>
      <fieldset>
        <legend>Avatar</legend>
        <div class="avatar-pick">
        <?php foreach ($avatars as $k => $sym): ?>
          <label><input type="radio" name="avatar" value="<?= $k ?>" <?= ($user['avatar'] ?? 'trefle') === $k ? 'checked' : '' ?>><span aria-label="<?= e($k) ?>"><?= $sym ?></span></label>
        <?php endforeach; ?>
        </div>
      </fieldset>
      <label>Mon niveau à la belote
        <select name="level"><?php foreach (['debutant', 'intermediaire', 'expert'] as $l): ?><option value="<?= $l ?>" <?= $user['level_declared'] === $l ? 'selected' : '' ?>><?= level_label($l) ?></option><?php endforeach; ?></select>
      </label>
      <h3>Accessibilité</h3>
      <label class="check"><input type="checkbox" name="comfort_mode" value="1" <?= $user['comfort_mode'] ? 'checked' : '' ?>> Mode confort : grandes cartes, textes agrandis, contraste renforcé</label>
      <label class="check"><input type="checkbox" name="reduce_motion" value="1" <?= $user['reduce_motion'] ? 'checked' : '' ?>> Réduire les animations</label>
      <h3>Confidentialité et e-mails</h3>
      <label class="check"><input type="checkbox" name="show_presence" value="1" <?= $user['show_presence'] ? 'checked' : '' ?>> Montrer aux autres quand je suis en ligne</label>
      <label class="check"><input type="checkbox" name="show_stats" value="1" <?= $user['show_stats'] ? 'checked' : '' ?>> Afficher mes statistiques et apparaître au classement</label>
      <label class="check"><input type="checkbox" name="notify_invites_email" value="1" <?= $user['notify_invites_email'] ? 'checked' : '' ?>> Recevoir un e-mail quand on m'invite à une table</label>
      <label class="check"><input type="checkbox" name="marketing" value="1" <?= $user['marketing_consent'] ? 'checked' : '' ?>> Recevoir les nouveautés de Ludizy</label>
      <button class="btn btn-orange" type="submit">Enregistrer</button>
    </form>

    <form method="post" action="/mon-compte/mot-de-passe/" class="panel form" id="mot-de-passe">
      <?= csrf_field() ?>
      <h2>Mot de passe</h2>
      <label>Mot de passe actuel<input type="password" name="current" required autocomplete="current-password"></label>
      <label>Nouveau mot de passe<input type="password" name="password" required autocomplete="new-password"></label>
      <label>Confirmez<input type="password" name="password_confirm" required autocomplete="new-password"></label>
      <button class="btn btn-violet" type="submit">Changer le mot de passe</button>
    </form>

    <div class="panel" id="suppression">
      <h2>Mes données</h2>
      <p>Adresse e-mail : <?= e($user['email']) ?></p>
      <p><a class="btn btn-outline-dark" href="/mon-compte/export/">Télécharger mes données</a></p>
      <details>
        <summary>Supprimer mon compte</summary>
        <form method="post" action="/mon-compte/supprimer/" class="form">
          <?= csrf_field() ?>
          <p>Votre pseudo, votre e-mail et vos préférences seront effacés. Cette action est définitive.</p>
          <label>Mot de passe<input type="password" name="password" required autocomplete="current-password"></label>
          <label>Tapez SUPPRIMER pour confirmer<input name="confirm" required autocomplete="off"></label>
          <button class="btn btn-danger" type="submit">Supprimer définitivement</button>
        </form>
      </details>
    </div>
  </div>
</section>
