'use strict';
/**
 * Une table de jeu. Le serveur fait autorité : il mélange, valide chaque action, compte les points
 * et n'envoie à chaque joueur que sa propre main.
 *
 * Chaque action humaine porte un identifiant unique (actionId, pour l'idempotence) et le dernier
 * numéro de séquence connu du client (seq) : une action en retard est refusée, un doublon est ignoré.
 */
const crypto = require('crypto');
const { prepareDeal, PROTOCOL } = require('../core/fairShuffle');

const QUICK_MESSAGES = ['Bonjour', 'Bonne partie', 'Bien joué', 'Merci', 'Désolé', 'À bientôt'];
const LEVELS = ['debutant', 'intermediaire', 'expert'];
const BOT_NAMES = ['Léon', 'Margot', 'Josette', 'Albert', 'Simone', 'Marcel'];

function cleanText(s, max) {
  return String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

function normalizeSettings(input = {}, user = {}) {
  const mode = ['training', 'public', 'private'].includes(input.mode) ? input.mode : 'public';
  const level = LEVELS.includes(input.level) ? input.level : (LEVELS.includes(user.level) ? user.level : 'debutant');
  const think = Number(input.thinkTime);
  return {
    game: 'belote',
    mode,
    name: cleanText(input.name, 40) || (mode === 'training' ? 'Entraînement' : `Table de ${user.name || 'Ludizy'}`),
    target: Number(input.target) === 1000 ? 1000 : 501,
    level,
    thinkTime: [20, 30, 45, 60, 90].includes(think) ? think : 30,
    chat: ['free', 'quick', 'off'].includes(input.chat) ? input.chat : 'free',
    botLevel: LEVELS.includes(input.botLevel) ? input.botLevel : (mode === 'training' ? level : 'intermediaire'),
  };
}

class Room {
  constructor({ id, game, settings, host, persistence, options, onChange, onClose }) {
    this.id = id;
    this.game = game;
    this.settings = settings;
    this.hostId = host.id;
    this.persistence = persistence;
    this.opt = options;               // { delays, reconnectGraceMs, waitingSeatGraceMs, inviteTtlMs, emptyRoomTtlMs }
    this.onChange = onChange || (() => {});
    this.onClose = onClose || (() => {});
    this.createdAt = Date.now();
    this.status = 'waiting';          // waiting | playing | finished | closed
    this.seats = [0, 1, 2, 3].map((index) => ({ index, kind: 'empty', sockets: new Set(), timeouts: 0 }));
    this.invites = new Map();         // token -> { expiresAt, revoked }
    this.seq = 0;
    this.matchNo = 0;
    this.state = null;
    this.timer = null;
    this.deadline = null;
    this.shuffle = null;
    this.reveals = [];
    this.readyNext = new Set();
    this.processed = new Set();
    this.lastSeqEvents = [];
    this.chatLog = new Map();         // userId -> [timestamps]
    this.emptyTimer = null;
    persistence.roomCreated(this);
  }

  /* ---------- Informations ---------- */
  humans() { return this.seats.filter((s) => s.kind === 'human'); }
  seatOf(userId) { return this.seats.find((s) => s.kind === 'human' && s.user.id === userId) || null; }
  freeSeat() { return this.seats.find((s) => s.kind === 'empty') || null; }

  seatsInfo() {
    return this.seats.map((s) => ({
      index: s.index,
      kind: s.kind,
      name: s.kind === 'empty' ? null : s.kind === 'bot' ? s.name : s.user.name,
      isBot: s.kind === 'bot',
      botLevel: s.kind === 'bot' ? s.botLevel : null,
      connected: s.kind === 'human' ? s.sockets.size > 0 : s.kind === 'bot',
      substitute: !!s.substitute,       // robot temporaire pendant une déconnexion
      abandoned: !!s.abandonedBy,       // place reprise par un robot après abandon
      isHost: s.kind === 'human' && s.user.id === this.hostId,
    }));
  }

  info() {
    return {
      id: this.id, game: this.settings.game, name: this.settings.name, mode: this.settings.mode,
      level: this.settings.level, target: this.settings.target, thinkTime: this.settings.thinkTime, chat: this.settings.chat,
      status: this.status, players: this.seats.filter((s) => s.kind !== 'empty').length,
      humans: this.humans().length, bots: this.seats.filter((s) => s.kind === 'bot').length,
      host: (this.seatOf(this.hostId) || {}).user?.name || null,
    };
  }

  /* ---------- Envois ---------- */
  sendTo(seat, event, data) { for (const sock of seat.sockets) sock.emit(event, data); }
  broadcast(event, data) { for (const s of this.humans()) this.sendTo(s, event, data); }

  roomPayload(seat) {
    const isHost = seat && seat.user && seat.user.id === this.hostId;
    const invites = isHost ? [...this.invites.entries()].filter(([, v]) => !v.revoked && v.expiresAt > Date.now())
      .map(([token, v]) => ({ token, expiresAt: v.expiresAt })) : [];
    return { room: this.info(), settings: this.settings, seats: this.seatsInfo(), you: seat ? seat.index : null, isHost, invites, quickMessages: QUICK_MESSAGES };
  }

  publishRoom() {
    for (const s of this.humans()) this.sendTo(s, 'room:state', this.roomPayload(s));
    this.onChange(this);
  }

  gamePayload(seat, events) {
    return {
      roomId: this.id, seq: this.seq, events,
      view: this.state ? this.game.privateState(this.state, seat.index) : null,
      seats: this.seatsInfo(), status: this.status,
      deadline: this.deadline, serverTime: Date.now(),
      fairness: this.shuffle ? { protocol: PROTOCOL, dealNo: this.state.dealNo, context: this.shuffle.context, commitment: this.shuffle.commitment } : null,
    };
  }

  publish(events, actor) {
    this.seq++;
    this.lastSeqEvents = events;
    for (const s of this.humans()) this.sendTo(s, 'game:update', { ...this.gamePayload(s, events), actor });
  }

  /* ---------- Arrivées et départs ---------- */
  join(user, socket, { invite } = {}) {
    if (this.status === 'closed') return { ok: false, error: 'table_closed' };
    const existing = this.seatOf(user.id);
    if (existing) { this.attach(existing, socket); return { ok: true, seat: existing.index, reconnected: true }; }
    if (this.settings.mode === 'training') return { ok: false, error: 'training_private' };
    if (user.guest) return { ok: false, error: 'account_required' };
    if (this.settings.mode === 'private' && !this.inviteValid(invite)) return { ok: false, error: 'invite_invalid' };
    if (this.status !== 'waiting') return { ok: false, error: 'table_started' };
    const seat = this.freeSeat();
    if (!seat) return { ok: false, error: 'table_full' };
    this.seatHuman(seat, user);
    this.attach(seat, socket);
    if (this.seats.every((s) => s.kind === 'human')) this.startMatch();
    else this.publishRoom();
    return { ok: true, seat: seat.index };
  }

  seatHuman(seat, user) {
    Object.assign(seat, { kind: 'human', user: { id: user.id, name: user.name, guest: !!user.guest }, substitute: false, timeouts: 0 });
  }

  seatBot(seat, level) {
    const used = new Set(this.seats.map((s) => s.name).filter(Boolean));
    const name = BOT_NAMES.find((n) => !used.has(n)) || `Robot ${seat.index + 1}`;
    Object.assign(seat, { kind: 'bot', name, botLevel: level || this.settings.botLevel });
  }

  attach(seat, socket) {
    seat.sockets.add(socket);
    socket.data.roomId = this.id;
    clearTimeout(seat.graceTimer); seat.graceTimer = null;
    clearTimeout(this.emptyTimer); this.emptyTimer = null;
    const wasSubstitute = seat.substitute;
    seat.substitute = false;
    socket.emit('room:state', this.roomPayload(seat));
    if (this.state) {
      socket.emit('game:reconnect', { ...this.gamePayload(seat, []), reveals: this.reveals.slice(-3) });
      if (wasSubstitute) this.persistence.fairplay(this, seat.user, 'reconnect');
      if (this.status === 'playing' && (this.state.turn === seat.index || !this.timer)) this.schedule([]);
    }
    this.publishRoom();
  }

  /** Le navigateur s'est déconnecté (réseau, onglet fermé…) : on garde la place un moment. */
  detach(socket) {
    const seat = this.seats.find((s) => s.sockets.has(socket));
    if (!seat) return;
    seat.sockets.delete(socket);
    if (seat.sockets.size) return;
    if (this.status === 'playing' && this.settings.mode !== 'training') {
      seat.graceTimer = setTimeout(() => {
        if (seat.kind !== 'human' || seat.sockets.size) return;
        seat.substitute = true;
        this.persistence.fairplay(this, seat.user, 'disconnect');
        this.publishRoom();
        if (this.state && this.state.turn === seat.index) this.schedule([]);
      }, this.opt.reconnectGraceMs);
    } else if (this.status !== 'playing') {
      seat.graceTimer = setTimeout(() => { if (!seat.sockets.size) this.removeHuman(seat); }, this.opt.waitingSeatGraceMs);
    }
    this.publishRoom();
    this.checkEmpty();
  }

  /** Départ volontaire. Pendant une partie, c'est un abandon : un robot reprend la place. */
  leave(userId) {
    const seat = this.seatOf(userId);
    if (!seat) return { ok: false, error: 'not_seated' };
    for (const sock of seat.sockets) { sock.data.roomId = null; sock.emit('room:left', { roomId: this.id }); }
    seat.sockets.clear();
    if (this.status === 'playing') {
      const user = seat.user;
      this.persistence.fairplay(this, user, 'abandon');
      clearTimeout(seat.graceTimer);
      Object.assign(seat, { abandonedBy: user, substitute: false, user: undefined });
      this.seatBot(seat, 'intermediaire');
      if (this.state.turn === seat.index) this.schedule([]);
    } else {
      this.removeHuman(seat, true);
    }
    this.transferHost();
    this.publishRoom();
    this.checkEmpty();
    return { ok: true };
  }

  removeHuman(seat, silent) {
    clearTimeout(seat.graceTimer);
    Object.assign(seat, { kind: 'empty', user: undefined, name: undefined, substitute: false, abandonedBy: undefined });
    seat.sockets.clear();
    this.transferHost();
    if (!silent) this.publishRoom();
    this.checkEmpty();
  }

  transferHost() {
    if (this.seatOf(this.hostId)) return;
    const next = this.humans()[0];
    if (next) this.hostId = next.user.id;
  }

  checkEmpty() {
    const someone = this.humans().some((s) => s.sockets.size > 0);
    if (someone) return;
    if (!this.humans().length) return this.close();
    clearTimeout(this.emptyTimer);
    // Entraînement : la partie attend le joueur (pas de robot à sa place) puis se ferme s'il ne revient pas.
    const ttl = this.settings.mode === 'training' ? Math.max(this.opt.reconnectGraceMs * 3, 60000) : this.opt.emptyRoomTtlMs;
    this.emptyTimer = setTimeout(() => {
      if (!this.humans().some((s) => s.sockets.size > 0)) this.close();
    }, ttl);
  }

  close() {
    if (this.status === 'closed') return;
    if (this.status === 'playing') this.persistence.matchEnded(this, { aborted: true, ...this.game.result(this.state) });
    this.status = 'closed';
    clearTimeout(this.timer); clearTimeout(this.emptyTimer);
    for (const s of this.seats) clearTimeout(s.graceTimer);
    this.persistence.roomClosed(this);
    this.onClose(this);
  }

  /* ---------- Invitations par lien ---------- */
  createInvite(userId) {
    if (userId !== this.hostId) return { ok: false, error: 'host_only' };
    if (this.settings.mode === 'training') return { ok: false, error: 'training_private' };
    const token = crypto.randomBytes(18).toString('base64url');
    const expiresAt = Date.now() + this.opt.inviteTtlMs;
    this.invites.set(token, { expiresAt, revoked: false });
    this.persistence.inviteCreated(this, token, userId, expiresAt);
    this.publishRoom();
    return { ok: true, token, expiresAt };
  }

  revokeInvite(userId, token) {
    if (userId !== this.hostId) return { ok: false, error: 'host_only' };
    const inv = this.invites.get(token);
    if (!inv) return { ok: false, error: 'invite_invalid' };
    inv.revoked = true;
    this.persistence.inviteRevoked(this, token);
    this.publishRoom();
    return { ok: true };
  }

  inviteValid(token) {
    const inv = token && this.invites.get(token);
    return !!inv && !inv.revoked && inv.expiresAt > Date.now();
  }

  /* ---------- Déroulement de la partie ---------- */
  start(userId, { fillWithBots } = {}) {
    if (userId !== this.hostId) return { ok: false, error: 'host_only' };
    if (this.status !== 'waiting' && this.status !== 'finished') return { ok: false, error: 'already_started' };
    if (this.freeSeat()) {
      if (!fillWithBots) return { ok: false, error: 'not_enough_players' };
      for (const s of this.seats) if (s.kind === 'empty') this.seatBot(s);
    }
    this.startMatch();
    return { ok: true };
  }

  startMatch() {
    this.matchNo++;
    this.matchId = `${this.id}-${this.matchNo}`;
    this.state = this.game.init({ target: this.settings.target, dealer: crypto.randomInt(4) });
    this.status = 'playing';
    this.reveals = [];
    this.processed.clear();
    for (const s of this.seats) s.timeouts = 0;
    this.persistence.matchStarted(this);
    this.publishRoom();
    this.startDeal();
  }

  startDeal() {
    if (this.status !== 'playing') return;
    this.readyNext.clear();
    const context = `ludizy|${this.id}|partie-${this.matchNo}|donne-${this.state.dealNo + 1}`;
    this.shuffle = prepareDeal(this.game.canonicalDeck(), context);
    const events = [
      { type: 'game:shuffle_commit', dealNo: this.state.dealNo + 1, protocol: PROTOCOL, context, commitment: this.shuffle.commitment },
      ...this.game.deal(this.state, this.shuffle.deck),
    ];
    this.persistence.dealStarted(this, this.shuffle);
    this.afterEvents(events, { kind: 'server' });
  }

  /** Publie les événements, révèle la graine si la donne est finie, puis prévoit la suite. */
  afterEvents(events, actor) {
    const ended = events.find((e) => e.type === 'game:round_end' || e.type === 'game:redeal');
    if (ended && this.shuffle) {
      const reveal = { type: 'game:shuffle_reveal', dealNo: this.state.dealNo, protocol: PROTOCOL, context: this.shuffle.context,
        commitment: this.shuffle.commitment, seed: this.shuffle.seed, deck: this.shuffle.deck };
      events = events.concat(reveal);
      this.reveals.push(reveal);
      this.persistence.dealEnded(this, this.shuffle, events.find((e) => e.type === 'game:round_end')?.result || null);
      this.shuffle = null;
    }
    this.deadline = null;
    this.schedule(events, true);
    this.publish(events, actor);
    if (this.game.isOver(this.state)) this.finishMatch();
  }

  schedule(lastEvents, silent) {
    clearTimeout(this.timer); this.timer = null;
    if (this.status !== 'playing' || !this.state) return;
    const st = this.state;
    const d = this.opt.delays;
    if (st.phase === 'finished') return;
    if (st.phase === 'deal_end') { this.timer = setTimeout(() => this.startDeal(), d.nextDeal); return; }
    if (st.phase === 'waiting_deal') { this.timer = setTimeout(() => this.startDeal(), d.redeal); return; }
    const seat = this.seats[st.turn];
    const pause = lastEvents.some((e) => e.type === 'game:trick_end') ? d.trick : 0;
    if (seat.kind === 'bot' || seat.substitute) {
      // Plus aucun humain connecté : la partie se met en pause (pas de partie jouée uniquement par des robots).
      if (!this.humans().some((s) => s.sockets.size > 0)) { this.deadline = null; return; }
      this.timer = setTimeout(() => this.robotMove(seat, seat.kind === 'bot' ? 'bot' : 'substitute'), d.bot + pause);
      this.deadline = null;
    } else {
      const ms = pause + this.settings.thinkTime * 1000;
      this.deadline = Date.now() + ms;
      this.timer = setTimeout(() => this.robotMove(seat, 'timeout'), ms);
      if (!silent) for (const s of this.humans()) this.sendTo(s, 'game:turn', { roomId: this.id, seq: this.seq, seat: seat.index, deadline: this.deadline, serverTime: Date.now() });
    }
  }

  robotMove(seat, reason) {
    if (this.status !== 'playing' || this.state.turn !== seat.index) return;
    const view = this.game.privateState(this.state, seat.index);
    const level = seat.kind === 'bot' ? seat.botLevel : 'intermediaire';
    const action = this.game.bot.chooseAction(view, level);
    if (reason === 'timeout') seat.timeouts++;
    const events = this.game.applyAction(this.state, seat.index, action);
    this.persistence.action(this, this.seq + 1, seat, action, reason);
    this.afterEvents(events, { kind: reason, seat: seat.index });
  }

  action(userId, payload = {}) {
    const seat = this.seatOf(userId);
    if (!seat) return { ok: false, error: 'not_seated' };
    if (this.status !== 'playing') return { ok: false, error: 'not_playing' };
    const actionId = typeof payload.actionId === 'string' ? payload.actionId.slice(0, 64) : '';
    if (!actionId) return { ok: false, error: 'action_id_required' };
    if (this.processed.has(`${userId}:${actionId}`)) return { ok: true, duplicate: true, seq: this.seq };
    if (payload.seq !== this.seq) return { ok: false, error: 'stale', seq: this.seq };
    const action = payload.type === 'bid' ? { type: 'bid', suit: payload.suit || null }
      : payload.type === 'play' ? { type: 'play', card: payload.card } : null;
    if (!action) return { ok: false, error: 'unknown_action' };
    let events;
    try {
      events = this.game.applyAction(this.state, seat.index, action);
    } catch (e) {
      if (e.code === 'illegal_action') return { ok: false, error: 'illegal', message: e.message };
      throw e;
    }
    this.processed.add(`${userId}:${actionId}`);
    if (this.processed.size > 2000) this.processed = new Set([...this.processed].slice(-1000));
    seat.timeouts = 0;
    this.persistence.action(this, this.seq + 1, seat, action, 'human');
    this.afterEvents(events, { kind: 'human', seat: seat.index });
    return { ok: true, seq: this.seq };
  }

  /** « Donne suivante » : quand tous les joueurs présents sont prêts, on n'attend pas la minuterie. */
  next(userId) {
    const seat = this.seatOf(userId);
    if (!seat || this.status !== 'playing' || this.state.phase !== 'deal_end') return { ok: false };
    this.readyNext.add(userId);
    const waiting = this.humans().filter((s) => s.sockets.size && !s.substitute && !this.readyNext.has(s.user.id));
    if (!waiting.length) { clearTimeout(this.timer); this.startDeal(); }
    return { ok: true };
  }

  finishMatch() {
    clearTimeout(this.timer);
    this.status = 'finished';
    this.deadline = null;
    this.persistence.matchEnded(this, this.game.result(this.state));
    this.publishRoom();
  }

  rematch(userId) {
    if (userId !== this.hostId) return { ok: false, error: 'host_only' };
    if (this.status !== 'finished') return { ok: false, error: 'not_finished' };
    for (const s of this.seats) if (s.kind === 'empty') this.seatBot(s);
    this.startMatch();
    return { ok: true };
  }

  /* ---------- Chat ---------- */
  chat(userId, msg = {}) {
    const seat = this.seatOf(userId);
    if (!seat) return { ok: false, error: 'not_seated' };
    if (this.settings.chat === 'off') return { ok: false, error: 'chat_off' };
    let text; let quick = false;
    if (msg.quick !== undefined) {
      if (!QUICK_MESSAGES.includes(msg.quick)) return { ok: false, error: 'invalid' };
      text = msg.quick; quick = true;
    } else {
      if (this.settings.chat !== 'free') return { ok: false, error: 'quick_only' };
      text = cleanText(msg.text, 200);
      if (!text) return { ok: false, error: 'empty' };
    }
    const now = Date.now();
    const recent = (this.chatLog.get(userId) || []).filter((t) => now - t < 10000);
    if (recent.length >= 5) return { ok: false, error: 'too_fast' };
    recent.push(now); this.chatLog.set(userId, recent);
    const message = { roomId: this.id, seat: seat.index, name: seat.user.name, userId, text, quick, at: now };
    this.broadcast('chat:message', message);
    this.persistence.chat(this, seat.user, text, quick);
    return { ok: true };
  }
}

module.exports = { Room, normalizeSettings, QUICK_MESSAGES, LEVELS };
