<?php
/** Application de belote : entraînement, salon et table. Variable : $mode (training | lobby | table). */
$server = rtrim((string) config('game_server.public_url'), '/');
?>
<div class="lz-wrap">
<div id="lzApp" class="lz-app" data-mode="<?= e($mode) ?>" data-server="<?= e($server) ?>" data-logged="<?= $user ? '1' : '0' ?>">
  <div id="lzBanner" class="lz-banner" role="status" hidden></div>

  <!-- Entraînement : choix avant de commencer -->
  <section id="lzTraining" class="lz-panel" hidden>
    <h1>Belote contre l'ordinateur</h1>
    <p>Vous jouez avec un robot partenaire (en face) contre deux robots. Gratuit, sans inscription.</p>
    <form id="trainingForm" class="form">
      <label>Niveau des robots
        <select name="botLevel"><option value="debutant">Débutant</option><option value="intermediaire" selected>Intermédiaire</option><option value="expert">Expert</option></select>
      </label>
      <label>Partie en
        <select name="target"><option value="501">501 points</option><option value="1000">1 000 points</option></select>
      </label>
      <button class="btn btn-orange btn-lg" type="submit">▶ Commencer la partie</button>
    </form>
    <?php if (!$user): ?><p class="muted">Avec un <a href="/inscription/">compte gratuit</a>, vos statistiques sont conservées et vous pouvez jouer avec d'autres personnes.</p><?php endif; ?>
  </section>

  <!-- Salon -->
  <section id="lzLobby" class="lz-panel" hidden>
    <h1>Salon de belote</h1>
    <?php if (!$user): ?>
      <p>Pour jouer avec d'autres personnes, <a href="/connexion/?retour=/jeux/belote/salon/">connectez-vous</a> ou <a href="/inscription/">créez un compte gratuit</a>.</p>
    <?php else: ?>
    <div class="lobby-actions">
      <button class="btn btn-orange btn-lg" id="bQuick" type="button">⚡ Partie rapide</button>
      <label class="inline-label">Niveau
        <select id="levelFilter"><option value="">Tous les niveaux</option><option value="debutant">Débutant</option><option value="intermediaire">Intermédiaire</option><option value="expert">Expert</option></select>
      </label>
      <a class="btn btn-ghost" href="/jeux/belote/contre-ordinateur/">🤖 S'entraîner</a>
    </div>
    <p id="lobbyStats" class="muted"></p>
    <h2>Tables ouvertes</h2>
    <ul id="roomList" class="room-list"></ul>
    <details id="createBox" class="create-box">
      <summary>Créer une table</summary>
      <form id="createForm" class="form grid-form">
        <label>Nom de la table<input name="name" maxlength="40" placeholder="Table de <?= e($user['username']) ?>"></label>
        <label>Accès<select name="mode"><option value="public">Publique (visible dans le salon)</option><option value="private">Privée (sur invitation par lien)</option></select></label>
        <label>Niveau<select name="level"><?php foreach (['debutant', 'intermediaire', 'expert'] as $l): ?><option value="<?= $l ?>" <?= ($user['level_declared'] ?? '') === $l ? 'selected' : '' ?>><?= level_label($l) ?></option><?php endforeach; ?></select></label>
        <label>Partie en<select name="target"><option value="501">501 points</option><option value="1000">1 000 points</option></select></label>
        <label>Temps de réflexion<select name="thinkTime"><option value="20">20 secondes</option><option value="30" selected>30 secondes</option><option value="45">45 secondes</option><option value="60">60 secondes (confort)</option><option value="90">90 secondes (confort)</option></select></label>
        <label>Chat<select name="chat"><option value="free">Libre et messages rapides</option><option value="quick">Messages rapides seulement</option><option value="off">Désactivé</option></select></label>
        <button class="btn btn-orange" type="submit">Créer la table</button>
      </form>
    </details>
    <?php endif; ?>
  </section>

  <!-- Table de jeu -->
  <section id="lzTable" hidden>
    <div class="app">
      <header class="tbl-head">
        <div class="brand">
          <div class="name" id="tableName">Table de belote</div>
          <div class="tag" id="tableInfo"></div>
        </div>
        <div class="tools">
          <button class="btn btn-ghost" id="bRules" type="button">Règles</button>
          <button class="btn btn-ghost" id="bLast" type="button">Dernier pli</button>
          <button class="btn btn-ghost" id="bLeave" type="button">Quitter la table</button>
        </div>
      </header>
      <div id="waitingRoom" class="waiting" hidden></div>
      <div id="playArea" hidden>
        <section class="scorebar" aria-label="Score">
          <div class="scores">
            <div class="team us"><div class="lbl">Votre équipe</div><div class="pts" id="sUs">0</div></div>
            <div class="team them"><div class="lbl">Adversaires</div><div class="pts" id="sThem">0</div></div>
          </div>
          <div class="contract" id="contract"></div>
        </section>
        <main class="table" aria-label="Table de jeu">
          <div class="seat n" id="seat-n"></div>
          <div class="seat w" id="seat-w"></div>
          <div class="center"><div id="trickArea"></div><div class="status" id="status" role="status"></div></div>
          <div class="seat e" id="seat-e"></div>
          <div class="seat s" id="seat-s"></div>
        </main>
        <section class="handwrap">
          <div class="actions" id="actions"></div>
          <div class="hand" id="hand" aria-label="Votre main"></div>
          <div class="hint" id="hint" aria-live="polite"></div>
        </section>
      </div>
    </div>
    <aside class="tbl-side">
      <div id="chatBox" class="side-box" hidden>
        <h3>Discussion</h3>
        <div id="quickMsgs" class="quick-msgs"></div>
        <ul id="chatLog" class="chat-log" aria-live="polite"></ul>
        <form id="chatForm"><input name="text" maxlength="200" placeholder="Votre message…" aria-label="Votre message"><button class="btn btn-violet" type="submit">Envoyer</button></form>
        <button class="btn btn-link" id="bReport" type="button">Signaler un joueur</button>
      </div>
      <div id="fairBox" class="side-box"></div>
    </aside>
  </section>
</div>
</div>
<div id="modalRoot"></div>
<template id="rulesTpl">
  <h2 id="mt">Règles de la belote</h2>
  <p class="sub">Vous jouez avec votre partenaire (en face) contre les deux autres joueurs.</p>
  <h3>La prise</h3><ul><li>Chacun reçoit 5 cartes et une carte est retournée.</li><li>Au premier tour, on peut prendre à la couleur de la carte retournée. Au second tour, on peut choisir une autre couleur.</li><li>Le preneur reçoit la carte retournée et 2 cartes, les autres 3 cartes.</li></ul>
  <h3>Le jeu</h3><ul><li>On doit fournir la couleur demandée.</li><li>Sinon on doit couper avec un atout, sauf si son partenaire est maître du pli.</li><li>Si un atout est déjà posé, on doit monter au-dessus quand on le peut.</li><li>À l'atout, on doit toujours monter si possible.</li></ul>
  <h3>Le score</h3><ul><li>Dix de der : 10 points pour le dernier pli. Total : 162 points.</li><li>Roi et Dame d'atout dans la même main : belote-rebelote, 20 points.</li><li>Le preneur doit faire plus de points que la défense, sinon il est « dedans ».</li><li>Tous les plis : capot, 250 points.</li></ul>
  <p class="sub">Un rond orange en haut à droite d'une carte signale un atout. <a href="/jeux/belote/regles/" target="_blank">Règles complètes</a></p>
  <div class="foot"><button class="btn btn-violet" data-close type="button" data-autofocus>J'ai compris</button></div>
</template>
<script src="<?= e($server) ?>/socket.io/socket.io.min.js"></script>
<script src="<?= asset('js/belote-app.js') ?>"></script>
