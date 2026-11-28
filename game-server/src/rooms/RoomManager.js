'use strict';
/** Salons : création des tables, partie rapide, liste publique, invitations, compteurs réels. */
const crypto = require('crypto');
const { Room, normalizeSettings } = require('./Room');

class RoomManager {
  constructor({ games, persistence, options, onLobbyChange }) {
    this.games = games;
    this.persistence = persistence;
    this.options = options;
    this.rooms = new Map();
    this.onLobbyChange = onLobbyChange || (() => {});
  }

  newId() {
    let id;
    do { id = crypto.randomBytes(6).toString('base64url'); } while (this.rooms.has(id));
    return id;
  }

  create(user, input) {
    const settings = normalizeSettings(input, user);
    if (settings.mode !== 'training' && user.guest) return { ok: false, error: 'account_required' };
    const game = this.games[settings.game];
    const room = new Room({
      id: this.newId(), game, settings, host: user, persistence: this.persistence, options: this.options,
      onChange: () => this.onLobbyChange(),
      onClose: (r) => { this.rooms.delete(r.id); this.onLobbyChange(); },
    });
    this.rooms.set(room.id, room);
    room.seatHuman(room.seats[0], user);
    if (settings.mode === 'training') {
      for (const s of room.seats.slice(1)) room.seatBot(s, settings.botLevel);
    }
    return { ok: true, room };
  }

  get(id) { return this.rooms.get(id) || null; }

  findByInvite(token) {
    if (typeof token !== 'string') return null;
    for (const r of this.rooms.values()) if (r.invites.has(token)) return r;
    return null;
  }

  /** Table où l'utilisateur est assis (une seule à la fois). */
  roomOf(userId) {
    for (const r of this.rooms.values()) if (r.status !== 'closed' && r.seatOf(userId)) return r;
    return null;
  }

  /** Partie rapide : une place libre au bon niveau, sinon une nouvelle table publique. */
  quick(user, { level } = {}) {
    const candidates = this.list({ level }).filter((r) => r.players < 4);
    candidates.sort((a, b) => b.players - a.players);
    if (candidates.length) return { ok: true, room: this.rooms.get(candidates[0].id), created: false };
    const res = this.create(user, { mode: 'public', level, name: 'Partie rapide' });
    return res.ok ? { ...res, created: true } : res;
  }

  list({ level } = {}) {
    return [...this.rooms.values()]
      .filter((r) => r.settings.mode === 'public' && r.status === 'waiting' && (!level || r.settings.level === level))
      .map((r) => r.info());
  }

  stats() {
    const online = new Set();
    let playing = 0; let waiting = 0;
    for (const r of this.rooms.values()) {
      if (r.status === 'playing') playing++;
      if (r.status === 'waiting') waiting++;
      for (const s of r.humans()) if (s.sockets.size) online.add(s.user.id);
    }
    return { playersAtTables: online.size, tablesPlaying: playing, tablesWaiting: waiting };
  }
}

module.exports = { RoomManager };
