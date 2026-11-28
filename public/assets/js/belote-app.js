/**
 * Ludizy : client de la belote (salon + table). Le navigateur n'a aucune autorité :
 * il affiche ce que le serveur envoie et transmet les choix du joueur.
 */
(function () {
  'use strict';

  /* ---------- Constantes d'affichage ---------- */
  var SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
  var SNAME = { S: 'pique', H: 'cœur', D: 'carreau', C: 'trèfle' };
  var LETTER = { S: 'Pi', H: 'Co', D: 'Ca', C: 'Tr' }; // repère textuel en mode confort (couleur non seule)
  var RED = { H: 1, D: 1 };
  var LABEL = { J: 'V', Q: 'D', K: 'R' };
  var RNAME = { 7: 'Sept', 8: 'Huit', 9: 'Neuf', 10: 'Dix', J: 'Valet', Q: 'Dame', K: 'Roi', A: 'As' };
  var T_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
  var P_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
  var SUIT_ORDER = ['S', 'H', 'C', 'D'];
  var POS = ['s', 'e', 'n', 'w'];
  var LEVELS = { debutant: 'Débutant', intermediaire: 'Intermédiaire', expert: 'Expert' };
  var ERRORS = {
    table_not_found: "Cette table n'existe plus.",
    invite_invalid: "Ce lien d'invitation n'est plus valable : il a expiré ou a été annulé. Demandez un nouveau lien à votre ami.",
    table_full: 'Cette table est complète.',
    table_started: 'La partie a déjà commencé à cette table.',
    account_required: "Créez un compte gratuit (ou connectez-vous) pour jouer avec d'autres personnes.",
    training_private: "C'est une table d'entraînement personnelle.",
    host_only: "Seul l'hôte de la table peut faire cela.",
    not_enough_players: 'Il manque des joueurs : complétez avec des robots ou attendez.',
    too_fast: 'Doucement ! Attendez quelques secondes avant le prochain message.',
    chat_off: 'Le chat est désactivé à cette table.',
    quick_only: 'À cette table, seuls les messages rapides sont autorisés.',
    invalid_target: 'Choisissez un joueur à signaler.',
    server_error: 'Une erreur est survenue. Réessayez.',
  };

  var root = document.getElementById('lzApp');
  if (!root) return;
  var MODE = root.dataset.mode;             // training | lobby | table
  var SERVER = root.dataset.server;
  var LOGGED = root.dataset.logged === '1';
  var csrf = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';
  var params = new URLSearchParams(location.search);
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };

  /* ---------- État local (copie de ce que le serveur a envoyé) ---------- */
  var me = null, room = null, game = null, roomId = null, joinIntent = null;
  var reveals = [], chat = [], bubbles = {}, heldTrick = null, modal = null, lobby = { rooms: [], stats: null };
  var actionCounter = 0, sending = false, lastRound = null, gameOver = null;

  function suitOf(c) { return c.slice(-1); }
  function rankOf(c) { return c.slice(0, -1); }
  function cardName(c) { return RNAME[rankOf(c)] + ' de ' + SNAME[suitOf(c)]; }
  function rel(seat) { return POS[(seat - (game ? game.view.seat : (room ? room.you : 0)) + 4) % 4]; }
  function seatsInfo() { return (game && game.seats) || (room && room.seats) || []; }
  function seatName(i) {
    var s = seatsInfo()[i]; if (!s) return '';
    if (game && i === game.view.seat) return 'Vous';
    return s.name || 'Place libre';
  }
  function myTeam() { return game ? game.view.seat % 2 : 0; }
  function partnerOf(i) { return (i + 2) % 4; }

  /* ---------- Connexion au serveur de jeu ---------- */
  function fetchToken() {
    return fetch('/api/jeton-jeu/', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf } })
      .then(function (r) { if (!r.ok) throw new Error('jeton'); return r.json(); });
  }
  if (typeof io !== 'function') { banner('Le serveur de jeu est injoignable pour le moment. Réessayez dans quelques minutes.', true); return; }
  var socket = io(SERVER, {
    auth: function (cb) { fetchToken().then(function (d) { me = d.user; cb({ token: d.token }); }).catch(function () { cb({}); }); },
    transports: ['websocket', 'polling'],
  });

  function req(event, data) {
    return new Promise(function (resolve) {
      socket.timeout(8000).emit(event, data || {}, function (err, res) { resolve(err ? { ok: false, error: 'timeout' } : res); });
    });
  }

  socket.on('connect', function () {
    banner('');
    if (roomId) return join({ roomId: roomId });
    if (MODE === 'training') return showTrainingStart();
    if (MODE === 'table') {
      if (params.get('invitation')) return join({ invite: params.get('invitation') });
      if (params.get('salle')) return join({ roomId: params.get('salle') });
    }
    openLobby();
  });
  socket.on('connect_error', function () { banner('Connexion au serveur de jeu… (nouvel essai automatique)', true); });
  socket.on('disconnect', function (reason) { if (reason !== 'io client disconnect') banner('Connexion perdue. Reconnexion en cours… Votre place est gardée.', true); });

  socket.on('lobby:rooms', function (d) { lobby.rooms = d.rooms; lobby.stats = d.stats; if (!roomId) renderLobby(); });
  socket.on('room:state', function (r) { room = r; roomId = r.room.id; render(); });
  socket.on('room:left', function () { resetTable(); openLobby(); });
  socket.on('game:reconnect', function (p) { reveals = p.reveals || reveals; applyUpdate(p); });
  socket.on('game:update', applyUpdate);
  socket.on('game:turn', function (t) { if (game && t.roomId === game.roomId) { game.deadline = t.deadline; game.clockSkew = Date.now() - t.serverTime; render(); } });
  socket.on('chat:message', function (m) {
    chat.push(m); if (chat.length > 60) chat.shift();
    if (m.quick || m.text.length <= 40) bubble(m.seat, m.text, false, 2600);
    renderChat();
  });

  function join(payload) {
    joinIntent = payload;
    return req('room:join', payload).then(function (r) {
      if (!r.ok) { showError(r.error); if (MODE !== 'training') openLobby(); return; }
      onJoined(r.roomId);
    });
  }

  function onJoined(id) {
    roomId = id;
    if (MODE !== 'training') history.replaceState(null, '', '/jeux/belote/table/?salle=' + encodeURIComponent(id));
    showView('table');
    render();
  }

  function resetTable() {
    room = null; game = null; roomId = null; reveals = []; chat = []; bubbles = {}; heldTrick = null; modal = null; lastRound = null; gameOver = null;
    renderModal();
  }

  /* ---------- Mises à jour de partie ---------- */
  function applyUpdate(p) {
    var first = !game;
    game = p;
    game.clockSkew = Date.now() - p.serverTime;
    (p.events || []).forEach(function (e) {
      if (e.type === 'game:deal') { heldTrick = null; lastRound = null; gameOver = null; if (modal && (modal.type === 'round' || modal.type === 'end')) modal = null; }
      if (e.type === 'game:bid') bubble(e.seat, e.suit ? 'Je prends à ' + SYM[e.suit] + ' !' : 'Je passe', !!e.suit, e.suit ? 2600 : 1600);
      if (e.type === 'game:belote') bubble(e.seat, e.word + ' !', true, 2000);
      if (e.type === 'game:redeal') say('Personne ne prend : nouvelle donne.');
      if (e.type === 'game:trick_end') heldTrick = { cards: e.cards, winner: e.winner, until: Date.now() + 1300 };
      if (e.type === 'game:shuffle_reveal') { reveals.push(e); if (reveals.length > 30) reveals.shift(); }
      if (e.type === 'game:round_end') { lastRound = e.result; modal = { type: 'round' }; }
      if (e.type === 'game:end') { gameOver = e.result; }
    });
    if (first) showView('table');
    if (heldTrick) setTimeout(render, 1350);
    render();
  }

  /* ---------- Envoi des choix du joueur ---------- */
  function sendAction(event, payload) {
    if (sending || !game) return;
    sending = true;
    payload.seq = game.seq;
    payload.actionId = Date.now().toString(36) + '-' + (++actionCounter);
    req(event, payload).then(function (r) {
      sending = false;
      if (!r.ok && r.error === 'illegal') say(r.message || 'Coup non autorisé');
      else if (!r.ok && r.error !== 'stale' && r.error !== 'timeout') showError(r.error);
      render();
    });
  }

  /* ---------- Bulles et messages ---------- */
  function bubble(seat, text, hot, ms) {
    var b = { text: text, hot: hot };
    bubbles[seat] = b; render();
    setTimeout(function () { if (bubbles[seat] === b) { delete bubbles[seat]; render(); } }, ms || 1800);
  }
  function say(text) { var el = $('status'); if (el) { el.textContent = text; el.hidden = false; } }
  function banner(text, warn) { var b = $('lzBanner'); if (!b) return; b.textContent = text; b.hidden = !text; b.classList.toggle('warn', !!warn); }
  function showError(code) { banner(ERRORS[code] || ('Action impossible (' + code + ').'), true); setTimeout(function () { banner(''); }, 6000); }

  /* ---------- Vues ---------- */
  function showView(v) {
    $('lzLobby').hidden = v !== 'lobby';
    $('lzTraining').hidden = v !== 'training';
    $('lzTable').hidden = v !== 'table';
  }

  function showTrainingStart() {
    showView('training');
    var form = $('trainingForm');
    try { var saved = JSON.parse(localStorage.getItem('ludizy-entrainement') || '{}'); if (saved.botLevel) form.elements.botLevel.value = saved.botLevel; if (saved.target) form.elements.target.value = saved.target; } catch (e) {}
    form.onsubmit = function (ev) {
      ev.preventDefault();
      var opts = { mode: 'training', botLevel: form.elements.botLevel.value, level: form.elements.botLevel.value, target: Number(form.elements.target.value) };
      try { localStorage.setItem('ludizy-entrainement', JSON.stringify(opts)); } catch (e) {}
      req('room:create', opts).then(function (r) { if (!r.ok) return showError(r.error); roomId = r.roomId; showView('table'); render(); });
    };
  }

  /* ----- Salon ----- */
  function openLobby() {
    if (MODE === 'training') return showTrainingStart();
    if (!LOGGED) { showView('lobby'); renderLobby(); return; }
    showView('lobby');
    req('lobby:subscribe').then(function (r) {
      if (!r.ok) return;
      lobby.rooms = r.rooms; lobby.stats = r.stats;
      if (r.currentRoom && !roomId) return join({ roomId: r.currentRoom.id });
      renderLobby();
    });
    if (params.get('creer') === 'privee') { var f = $('createForm'); if (f) { f.elements.mode.value = 'private'; $('createBox').open = true; } }
  }

  function renderLobby() {
    var list = $('roomList'); if (!list) return;
    var filter = $('levelFilter').value;
    var rooms = lobby.rooms.filter(function (r) { return !filter || r.level === filter; });
    list.innerHTML = rooms.length ? rooms.map(function (r) {
      return '<li class="room-item"><div><strong>' + esc(r.name) + '</strong><span class="pill lvl-' + r.level + '">' + LEVELS[r.level] + '</span>'
        + '<div class="muted">' + r.players + '/4 joueurs · ' + r.target + ' points · ' + r.thinkTime + ' s par coup' + (r.host ? ' · hôte : ' + esc(r.host) : '') + '</div></div>'
        + '<button class="btn btn-violet" data-join="' + esc(r.id) + '" type="button">Rejoindre</button></li>';
    }).join('') : '<li class="empty">Aucune table ouverte' + (filter ? ' à ce niveau' : '') + ' pour le moment. Lancez une partie rapide ou créez votre table : des robots peuvent compléter.</li>';
    var st = lobby.stats;
    $('lobbyStats').textContent = st ? (st.tablesPlaying + ' table' + (st.tablesPlaying > 1 ? 's' : '') + ' en cours · ' + st.playersAtTables + ' joueur' + (st.playersAtTables > 1 ? 's' : '') + ' attablé' + (st.playersAtTables > 1 ? 's' : '')) : '';
  }

  /* ----- Table ----- */
  function render() {
    if (!roomId && !game) return;
    renderHeader();
    if (!game || (room && room.room.status === 'waiting')) { renderWaiting(); renderChat(); renderFair(); return; }
    $('waitingRoom').hidden = true; $('playArea').hidden = false;
    var v = game.view;
    renderScores(v);
    for (var i = 0; i < 4; i++) renderSeat(i, v);
    renderCenter(v);
    renderActions(v);
    renderHand(v);
    renderFair();
    renderModal();
  }

  function renderHeader() {
    var r = room && room.room;
    $('tableName').textContent = r ? r.name : 'Table de belote';
    $('tableInfo').textContent = r ? ((r.mode === 'training' ? 'Entraînement' : r.mode === 'private' ? 'Table privée' : 'Table publique') + ' · ' + LEVELS[r.level] + ' · ' + r.target + ' points') : '';
    $('chatBox').hidden = !r || r.mode === 'training' || r.chat === 'off';
  }

  function renderWaiting() {
    $('waitingRoom').hidden = false; $('playArea').hidden = true;
    if (!room) return;
    var host = room.isHost;
    var html = '<h2>En attente des joueurs</h2><ol class="wait-seats">';
    room.seats.forEach(function (s) {
      var team = s.index % 2 === room.you % 2 ? 'Votre équipe' : 'Adversaires';
      html += '<li class="' + (s.kind === 'empty' ? 'empty' : '') + '"><span class="pos">' + team + '</span> '
        + (s.kind === 'empty' ? '<em>Place libre</em>' : (s.isBot ? '🤖 ' : '') + esc(s.index === room.you ? 'Vous' : s.name) + (s.isHost ? ' <span class="pill">hôte</span>' : '') + (s.kind === 'human' && !s.connected ? ' <span class="pill warn">reconnexion…</span>' : ''))
        + '</li>';
    });
    html += '</ol>';
    if (host) {
      if (room.room.mode !== 'training') {
        html += '<div class="invite"><h3>Inviter des amis</h3><p>Envoyez ce lien à vos amis (par e-mail, SMS…). Il est valable 24 heures et vous pouvez l\'annuler.</p>';
        if (room.invites.length) {
          room.invites.forEach(function (inv) {
            var link = location.origin + '/jeux/belote/table/?invitation=' + encodeURIComponent(inv.token);
            html += '<div class="invite-row"><input readonly value="' + esc(link) + '" aria-label="Lien d\'invitation"><button class="btn btn-orange" data-copy="' + esc(link) + '" type="button">Copier le lien</button><button class="btn btn-link" data-revoke="' + esc(inv.token) + '" type="button">Annuler ce lien</button></div>';
          });
        } else html += '<button class="btn btn-orange" id="bInvite" type="button">Créer un lien d\'invitation</button>';
        html += '</div>';
      }
      html += '<div class="row"><button class="btn btn-violet" id="bStartBots" type="button">Commencer en complétant avec des robots</button></div>';
      html += '<p class="muted">La partie démarre toute seule quand les 4 places sont prises.</p>';
    } else {
      html += '<p>La partie démarre dès que la table est complète ou quand l\'hôte la lance.</p>';
    }
    html += '<button class="btn btn-link" id="bLeave2" type="button">Quitter la table</button>';
    $('waitingRoom').innerHTML = html;
  }

  function renderScores(v) {
    var t = myTeam();
    $('sUs').textContent = v.scores[t];
    $('sThem').textContent = v.scores[1 - t];
    var lit = v.litige ? ' · ' + v.litige + ' pts en litige' : '';
    var html;
    if (v.trump) html = 'Donne n° ' + v.dealNo + ' · Atout <b><span class="sym ' + (RED[v.trump] ? 'red' : '') + '">' + SYM[v.trump] + '</span> ' + SNAME[v.trump] + '</b>, pris par <b>' + esc(v.taker === v.seat ? 'vous' : seatName(v.taker)) + '</b> · objectif ' + v.target + lit;
    else html = 'Donne n° ' + (v.dealNo || 1) + ' · ' + (v.phase === 'bidding' ? 'enchères, ' + (v.bidRound === 2 ? 'second tour' : 'premier tour') : 'distribution') + ' · objectif ' + v.target + ' points' + lit;
    $('contract').innerHTML = html;
  }

  function renderSeat(i, v) {
    var el = $('seat-' + rel(i)), s = seatsInfo()[i] || {}, b = bubbles[i];
    var chip = v.dealer === i ? '<span class="chip" title="Donneur">D</span>' : '';
    var taker = v.taker === i && v.phase !== 'bidding' ? ' <span class="badge">Preneur</span>' : '';
    var html = b ? '<div class="bubble ' + (b.hot ? 'hot' : '') + '">' + esc(b.text) + '</div>' : '';
    var active = v.turn === i && (v.phase === 'bidding' || v.phase === 'playing');
    if (i === v.seat) {
      html += '<div class="who">Vous' + chip + taker + '</div>';
    } else {
      var icon = s.isBot ? '🤖' : (s.substitute ? '🤖' : '🙂');
      html += '<div class="avatar" aria-hidden="true">' + icon + chip + '</div>';
      html += '<div class="who">' + esc(s.name || '') + (i === partnerOf(v.seat) ? ' · Partenaire' : '') + taker + '</div>';
      if (s.substitute) html += '<div class="tag">Robot temporaire (reconnexion…)</div>';
      else if (s.abandoned) html += '<div class="tag">Robot (joueur parti)</div>';
      else if (s.isBot) html += '<div class="tag">Robot ' + (LEVELS[s.botLevel] || '').toLowerCase() + '</div>';
      var n = v.handCounts[i];
      html += '<div class="backs" aria-label="' + n + ' cartes">' + new Array(n + 1).join('<div class="back"></div>') + '</div>';
    }
    if (active && game.deadline && !(seatsInfo()[i] || {}).isBot) {
      var left = Math.max(0, Math.round((game.deadline - (Date.now() - (game.clockSkew || 0))) / 1000));
      html += '<div class="clock" aria-label="Temps restant">⏱ ' + left + ' s</div>';
    }
    el.innerHTML = html;
    el.classList.toggle('active', active);
  }

  function cardHTML(c, opts) {
    opts = opts || {};
    var s = suitOf(c), r = rankOf(c), trump = game && game.view.trump === s && opts.mark !== false;
    var cls = ['card', RED[s] ? 'red' : 'black', trump ? 'trump' : '', opts.cls || ''].join(' ');
    var inner = '<span class="rk">' + (LABEL[r] || r) + '</span><span class="su">' + SYM[s] + '</span><span class="sl" aria-hidden="true">' + LETTER[s] + '</span>';
    if (opts.button) return '<button type="button" class="' + cls + '" data-card="' + c + '"' + (opts.disabled ? ' disabled aria-disabled="true"' : '') + ' aria-label="' + cardName(c) + (opts.disabled ? ' (non jouable)' : '') + '">' + inner + '</button>';
    return '<div class="' + cls + '" role="img" aria-label="' + cardName(c) + '">' + inner + '</div>';
  }

  function renderCenter(v) {
    var area = $('trickArea'), html = '';
    var held = heldTrick && Date.now() < heldTrick.until && !v.trick.length;
    var cards = held ? heldTrick.cards : v.trick;
    if (v.turned && v.phase === 'bidding') html += '<div class="turned">' + cardHTML(v.turned, { mark: false }) + '<span>Carte retournée</span></div>';
    cards.forEach(function (e) {
      html += '<div class="slot ' + rel(e.seat) + (held && e.seat === heldTrick.winner ? ' win' : '') + '">' + cardHTML(e.card) + '</div>';
    });
    var key = (v.turned || '') + '|' + cards.map(function (e) { return e.card; }).join(',') + (held ? '|w' : '');
    if (area.dataset.key !== key) { area.innerHTML = html; area.dataset.key = key; }
    var st = $('status'), text = '';
    if (held) text = (heldTrick.winner === v.seat ? 'Vous remportez' : seatName(heldTrick.winner) + ' remporte') + ' le pli';
    else if (v.phase === 'bidding' || v.phase === 'playing') {
      text = v.turn === v.seat ? (v.phase === 'bidding' ? 'À vous de parler' : 'À vous de jouer') : seatName(v.turn) + (v.phase === 'bidding' ? ' réfléchit…' : ' joue…');
    } else if (v.phase === 'deal_end') text = 'Fin de la donne';
    else if (v.phase === 'waiting_deal') text = 'Nouvelle distribution…';
    else if (v.phase === 'finished') text = 'Partie terminée';
    st.textContent = text; st.hidden = !text;
  }

  function renderActions(v) {
    var a = '';
    if (v.phase === 'bidding' && v.turn === v.seat && v.legal.length) {
      var suits = v.legal.filter(function (x) { return x.suit; }).map(function (x) { return x.suit; });
      if (v.bidRound === 1) {
        a = '<div class="q">Voulez-vous prendre à ' + SYM[suits[0]] + ' ' + SNAME[suits[0]] + ' ?</div><div class="row">'
          + '<button class="btn btn-orange suitbtn" data-bid="' + suits[0] + '" type="button">Prendre ' + SYM[suits[0]] + '</button>'
          + '<button class="btn btn-violet" data-bid="pass" type="button">Passer</button></div>';
      } else {
        a = '<div class="q">Second tour : choisissez une autre couleur d\'atout, ou passez.</div><div class="row">'
          + suits.map(function (s) { return '<button class="btn btn-orange suitbtn" data-bid="' + s + '" type="button"><span class="sym">' + SYM[s] + '</span>' + SNAME[s].charAt(0).toUpperCase() + SNAME[s].slice(1) + '</button>'; }).join('')
          + '<button class="btn btn-violet" data-bid="pass" type="button">Passer</button></div>';
      }
    }
    var el = $('actions'); if (el.dataset.html !== a) { el.innerHTML = a; el.dataset.html = a; }
  }

  function sortHand(hand, trump) {
    var order = trump ? [trump].concat(SUIT_ORDER.filter(function (s) { return s !== trump; })) : SUIT_ORDER;
    return hand.slice().sort(function (a, b) {
      var sa = suitOf(a), sb = suitOf(b);
      if (sa !== sb) return order.indexOf(sa) - order.indexOf(sb);
      var o = sa === trump ? T_ORDER : P_ORDER;
      return o.indexOf(rankOf(b)) - o.indexOf(rankOf(a));
    });
  }

  function renderHand(v) {
    var myTurn = v.phase === 'playing' && v.turn === v.seat && !sending;
    var legal = {};
    if (myTurn) v.legal.forEach(function (x) { legal[x.card] = 1; });
    var html = sortHand(v.hand, v.trump).map(function (c) { var ok = !!legal[c]; return cardHTML(c, { button: true, disabled: !ok, cls: myTurn ? (ok ? 'ok' : 'off') : '' }); }).join('');
    var hand = $('hand'); if (hand.dataset.html !== html) { hand.innerHTML = html; hand.dataset.html = html; layoutHand(); }
    var hint = '';
    if (myTurn) {
      hint = 'Touchez une carte en surbrillance pour la jouer.';
      if (game.deadline) hint += ' Temps restant : ' + Math.max(0, Math.round((game.deadline - (Date.now() - (game.clockSkew || 0))) / 1000)) + ' s.';
    } else if (v.phase === 'bidding' && v.turn !== v.seat) hint = 'Les enchères sont en cours…';
    $('hint').textContent = hint;
  }

  function layoutHand() {
    var hand = $('hand'), cards = hand.children, n = cards.length; if (!n) return;
    var W = hand.clientWidth, cw = cards[0].getBoundingClientRect().width;
    var gap = n > 1 ? Math.min(8, (W - n * cw) / (n - 1)) : 0;
    for (var i = 0; i < n; i++) cards[i].style.marginLeft = i ? gap + 'px' : '0';
  }

  /* ----- Distribution vérifiable ----- */
  function verifyLink(r) {
    return '/jeu-equitable/?graine=' + r.seed + '&contexte=' + encodeURIComponent(r.context) + '&empreinte=' + r.commitment + '#verifier';
  }
  function renderFair() {
    var el = $('fairBox'); if (!el) return;
    var f = game && game.fairness;
    var html = '<h3>Jeu équitable</h3>';
    html += f ? '<p>Donne n° ' + f.dealNo + ' : empreinte publiée avant la distribution<br><code title="' + f.commitment + '">' + f.commitment.slice(0, 16) + '…' + f.commitment.slice(-8) + '</code></p>' : '<p class="muted">L\'empreinte de chaque donne s\'affiche ici avant la distribution.</p>';
    if (reveals.length) {
      html += '<p>Donnes terminées :</p><ul class="reveals">' + reveals.slice(-5).reverse().map(function (r) {
        return '<li>Donne n° ' + r.dealNo + ' <a href="' + verifyLink(r) + '" target="_blank" rel="noopener">Vérifier</a></li>';
      }).join('') + '</ul>';
    }
    if (el.dataset.html !== html) { el.innerHTML = html; el.dataset.html = html; }
  }

  /* ----- Chat ----- */
  function renderChat() {
    var box = $('chatBox'); if (!box || box.hidden || !room) return;
    var quick = $('quickMsgs');
    if (!quick.childElementCount) quick.innerHTML = (room.quickMessages || []).map(function (q) { return '<button class="btn btn-chip" data-quick="' + esc(q) + '" type="button">' + esc(q) + '</button>'; }).join('');
    $('chatForm').hidden = room.room.chat !== 'free';
    $('chatLog').innerHTML = chat.map(function (m) {
      return '<li><strong>' + esc(game && m.seat === game.view.seat ? 'Vous' : m.name) + ' :</strong> ' + esc(m.text) + '</li>';
    }).join('');
    $('chatLog').scrollTop = 1e6;
  }

  /* ----- Fenêtres ----- */
  function renderModal() {
    var rootM = $('modalRoot'), h = '';
    var v = game && game.view;
    if (modal && modal.type === 'round' && lastRound) h = roundModal(lastRound, v);
    else if (modal && modal.type === 'last') h = lastTrickModal(v);
    else if (modal && modal.type === 'rules') h = $('rulesTpl').innerHTML;
    else if (modal && modal.type === 'report') h = reportModal();
    else if (gameOver && (!modal || modal.type === 'end')) h = endModal(gameOver, v);
    var key = h + (v ? v.phase : '');
    if (rootM.dataset.key === key) return;
    rootM.dataset.key = key;
    rootM.innerHTML = h ? '<div class="overlay"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mt">' + h + '</div></div>' : '';
    var focus = rootM.querySelector('[data-autofocus]') || rootM.querySelector('.foot .btn');
    if (focus) focus.focus();
  }

  function roundModal(r, v) {
    var T = myTeam(), took = r.taker % 2 === T, tag, title;
    if (r.kind === 'fait') { tag = '<span class="result ' + (took ? 'ok' : 'ko') + '">Contrat réussi</span>'; title = took ? 'Bien joué, contrat rempli !' : 'Les adversaires ont rempli leur contrat'; }
    else if (r.kind === 'dedans') { tag = '<span class="result ' + (took ? 'ko' : 'ok') + '">Dedans !</span>'; title = took ? 'Votre équipe est dedans' : 'Les adversaires sont dedans !'; }
    else if (r.kind === 'capot' || r.kind === 'capot_defense') {
      var winT = r.kind === 'capot' ? r.taker % 2 : 1 - (r.taker % 2);
      tag = '<span class="result ' + (winT === T ? 'ok' : 'ko') + '">Capot !</span>'; title = winT === T ? 'Capot ! Tous les plis pour vous' : 'Capot des adversaires';
    } else { tag = '<span class="result eq">Litige</span>'; title = 'Égalité 81 à 81'; }
    var us = T, them = 1 - T;
    var der = function (t) { return r.der === t ? '10' : '–'; };
    var reveal = reveals.filter(function (x) { return x.dealNo === r.dealNo; })[0];
    var next = v && v.phase === 'deal_end';
    return tag + '<h2 id="mt">' + title + '</h2><p class="sub">' + esc(r.taker === v.seat ? 'Vous aviez' : seatName(r.taker) + ' avait') + ' pris à ' + SNAME[r.trump] + ' ' + SYM[r.trump] + '.</p>'
      + '<table class="pts-table"><thead><tr><th></th><th>Nous</th><th>Eux</th></tr></thead><tbody>'
      + '<tr><td>Points des plis</td><td>' + (r.cardPoints[us] - (r.der === us ? 10 : 0)) + '</td><td>' + (r.cardPoints[them] - (r.der === them ? 10 : 0)) + '</td></tr>'
      + '<tr><td>Dix de der</td><td>' + der(us) + '</td><td>' + der(them) + '</td></tr>'
      + '<tr><td>Belote-rebelote</td><td>' + (r.belote[us] || '–') + '</td><td>' + (r.belote[them] || '–') + '</td></tr>'
      + (r.litigeWon != null ? '<tr><td>Litige récupéré</td><td>' + (r.litigeWon === us ? r.litigeAmount : '–') + '</td><td>' + (r.litigeWon === them ? r.litigeAmount : '–') + '</td></tr>' : '')
      + '<tr><td><b>Marqué cette donne</b></td><td><b>' + r.add[us] + '</b></td><td><b>' + r.add[them] + '</b></td></tr>'
      + '<tr class="total"><td>Score total</td><td>' + r.total[us] + '</td><td>' + r.total[them] + '</td></tr></tbody></table>'
      + (reveal ? '<p class="sub small">Distribution vérifiable : <a href="' + verifyLink(reveal) + '" target="_blank" rel="noopener">vérifier cette donne</a></p>' : '')
      + '<div class="foot">' + (gameOver ? '<button class="btn btn-orange" data-modal="end" type="button" data-autofocus>Voir le résultat</button>'
        : next ? '<button class="btn btn-orange" id="bNext" type="button" data-autofocus>Donne suivante</button>' : '<button class="btn btn-violet" data-close type="button">Fermer</button>') + '</div>';
  }

  function endModal(res, v) {
    var T = myTeam(), win = res.winnerTeam === T;
    var hostBtn = room && room.isHost ? '<button class="btn btn-orange" id="bAgain" type="button" data-autofocus>Rejouer une partie</button>' : '<span class="muted">L\'hôte peut relancer une partie.</span>';
    return '<div class="big-trophy" aria-hidden="true">' + (win ? '🏆' : '🃏') + '</div><h2 id="mt">' + (win ? 'Victoire ! Votre équipe gagne la partie' : 'Les adversaires gagnent la partie') + '</h2>'
      + '<p class="sub">Score final : ' + res.scores[T] + ' à ' + res.scores[1 - T] + ' en ' + res.deals + ' donne' + (res.deals > 1 ? 's' : '') + '.</p>'
      + '<table><thead><tr><th>Donne</th><th>Preneur</th><th>Nous</th><th>Eux</th></tr></thead><tbody>'
      + res.history.map(function (r, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(r.taker === v.seat ? 'Vous' : seatName(r.taker)) + ' ' + SYM[r.trump] + '</td><td>' + r.add[T] + '</td><td>' + r.add[1 - T] + '</td></tr>'; }).join('')
      + '</tbody></table><div class="foot">' + hostBtn + (MODE === 'training' ? '' : '<button class="btn btn-violet" id="bLeave3" type="button">Retour au salon</button>') + '</div>';
  }

  function lastTrickModal(v) {
    var lt = v && v.lastTrick;
    return '<h2 id="mt">Dernier pli</h2>' + (lt ? '<p class="sub">Remporté par ' + esc(lt.winner === v.seat ? 'vous' : seatName(lt.winner)) + '.</p><div class="lt">'
      + lt.cards.map(function (e) { return '<figure class="' + (e.seat === lt.winner ? 'win' : '') + '">' + cardHTML(e.card) + '<figcaption>' + esc(seatName(e.seat)) + '</figcaption></figure>'; }).join('') + '</div>'
      : '<p class="sub">Aucun pli n\'a encore été joué dans cette donne.</p>') + '<div class="foot"><button class="btn btn-violet" data-close type="button" data-autofocus>Fermer</button></div>';
  }

  function reportModal() {
    var opts = seatsInfo().filter(function (s) { return s.kind === 'human' && game && s.index !== game.view.seat; })
      .map(function (s) { return '<option value="' + s.index + '">' + esc(s.name) + '</option>'; }).join('');
    if (!opts) return '<h2 id="mt">Signaler un joueur</h2><p class="sub">Il n\'y a pas d\'autre joueur humain à cette table.</p><div class="foot"><button class="btn btn-violet" data-close type="button">Fermer</button></div>';
    return '<h2 id="mt">Signaler un joueur</h2><p class="sub">Notre équipe examinera votre signalement. Aucune sanction n\'est automatique.</p>'
      + '<form id="reportForm" class="form"><label>Joueur<select name="seat">' + opts + '</select></label>'
      + '<label>Motif<select name="reason"><option value="insulte">Propos insultants</option><option value="triche">Suspicion de triche</option><option value="spam">Messages abusifs</option><option value="comportement">Comportement (abandons, lenteur volontaire…)</option><option value="autre">Autre</option></select></label>'
      + '<label>Précisions (facultatif)<textarea name="comment" maxlength="500" rows="3"></textarea></label>'
      + '<div class="foot"><button class="btn btn-link" data-close type="button">Annuler</button><button class="btn btn-orange" type="submit">Envoyer</button></div></form>';
  }

  /* ---------- Événements ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('button,[data-join]'); if (!t) return;
    if (t.dataset.bid) return sendAction('game:bid', { suit: t.dataset.bid === 'pass' ? null : t.dataset.bid });
    if (t.dataset.card) return sendAction('game:play_card', { card: t.dataset.card });
    if (t.dataset.join) return join({ roomId: t.dataset.join });
    if (t.dataset.quick) return req('chat:send', { quick: t.dataset.quick }).then(function (r) { if (!r.ok) showError(r.error); });
    if (t.dataset.copy) {
      var done = function () { t.textContent = 'Lien copié ✓'; setTimeout(function () { t.textContent = 'Copier le lien'; }, 2500); };
      if (navigator.clipboard) navigator.clipboard.writeText(t.dataset.copy).then(done, function () { t.previousSibling.select(); });
      else { t.previousSibling.select(); document.execCommand('copy'); done(); }
      return;
    }
    if (t.dataset.revoke) return req('room:invite_revoke', { token: t.dataset.revoke });
    if (t.dataset.modal) { modal = { type: t.dataset.modal }; return renderModal(); }
    if (t.hasAttribute('data-close')) { modal = null; return renderModal(); }
    switch (t.id) {
      case 'bQuick': return req('room:quick', { level: $('levelFilter').value || undefined }).then(function (r) { if (!r.ok) return showError(r.error); onJoined(r.roomId); });
      case 'bInvite': return req('room:invite').then(function (r) { if (!r.ok) showError(r.error); });
      case 'bStartBots': return req('room:start', { fillWithBots: true }).then(function (r) { if (!r.ok) showError(r.error); });
      case 'bNext': modal = null; renderModal(); return req('game:next');
      case 'bAgain':
        gameOver = null; modal = null;
        if (MODE === 'training' && !(room && room.isHost)) return;
        return req('room:rematch').then(function (r) { if (!r.ok) showError(r.error); });
      case 'bLeave': case 'bLeave2': case 'bLeave3':
        if (game && game.status === 'playing' && !gameOver && !confirmLeave()) return;
        return req('room:leave').then(function () {
          resetTable();
          if (MODE === 'training') location.href = '/jeux/belote/';
          else { history.replaceState(null, '', '/jeux/belote/salon/'); MODE = 'lobby'; openLobby(); }
        });
      case 'bRules': modal = { type: 'rules' }; return renderModal();
      case 'bLast': modal = { type: 'last' }; return renderModal();
      case 'bReport': modal = { type: 'report' }; return renderModal();
    }
  });

  function confirmLeave() {
    // Fenêtre native volontairement évitée : on utilise un second clic de confirmation.
    var b = document.activeElement;
    if (b && b.dataset.confirm === '1') return true;
    if (b) { b.dataset.confirm = '1'; b.textContent = 'Confirmer : quitter (un robot prendra votre place)'; setTimeout(function () { b.dataset.confirm = ''; b.textContent = 'Quitter la table'; }, 5000); }
    return false;
  }

  document.addEventListener('submit', function (e) {
    if (e.target.id === 'chatForm') {
      e.preventDefault();
      var input = e.target.elements.text, text = input.value.trim(); if (!text) return;
      req('chat:send', { text: text }).then(function (r) { if (r.ok) input.value = ''; else showError(r.error); });
    }
    if (e.target.id === 'createForm') {
      e.preventDefault();
      var f = e.target.elements;
      req('room:create', { mode: f.mode.value, name: f.name.value, level: f.level.value, target: Number(f.target.value), thinkTime: Number(f.thinkTime.value), chat: f.chat.value })
        .then(function (r) { if (!r.ok) return showError(r.error); onJoined(r.roomId); });
    }
    if (e.target.id === 'reportForm') {
      e.preventDefault();
      var g = e.target.elements;
      req('report:create', { seat: Number(g.seat.value), reason: g.reason.value, comment: g.comment.value }).then(function (r) {
        modal = null; renderModal(); banner(r.ok ? 'Merci, votre signalement a été transmis.' : (ERRORS[r.error] || 'Signalement impossible.'), !r.ok); setTimeout(function () { banner(''); }, 5000);
      });
    }
  });
  var lf = $('levelFilter'); if (lf) lf.addEventListener('change', renderLobby);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal && modal.type !== 'round') { modal = null; renderModal(); } });
  window.addEventListener('resize', layoutHand);
  setInterval(function () { if (game && game.deadline && game.view && (game.view.phase === 'playing' || game.view.phase === 'bidding')) { for (var i = 0; i < 4; i++) renderSeat(i, game.view); renderHand(game.view); } }, 1000);
  window.__ludizy = { get game() { return game; }, get room() { return room; }, socket: socket };
})();
