'use strict';
/**
 * Serveur de jeu Ludizy : Node.js + Socket.IO, moteur autoritaire.
 * Événements (cahier des charges §14) :
 *   client → serveur : lobby:subscribe, room:create, room:quick, room:join, room:leave, room:start,
 *                      room:rematch, room:invite, room:invite_revoke, game:bid, game:play_card,
 *                      game:next, chat:send, report:create
 *   serveur → client : lobby:rooms, room:state, room:left, game:update, game:turn, game:reconnect,
 *                      chat:message
 * Chaque requête reçoit une réponse { ok, error? } par accusé de réception Socket.IO.
 */
const http = require('http');
const { Server } = require('socket.io');
const auth = require('./core/auth');
const { GAMES } = require('./games');
const { RoomManager } = require('./rooms/RoomManager');
const { createPersistence } = require('./core/persistence');

const REPORT_REASONS = ['insulte', 'triche', 'spam', 'comportement', 'autre'];

function createGameServer(config, { logger = console } = {}) {
  if (!config.secret || config.secret.length < 32) throw new Error('GAME_TOKEN_SECRET manquant ou trop court (32 caractères minimum)');
  const persistence = config.persistence || createPersistence(config.db, logger);

  const httpServer = http.createServer((req, res) => {
    if (req.url === '/health') { res.writeHead(200, { 'Content-Type': 'application/json' }); return res.end('{"ok":true}'); }
    if (req.url === '/stats') {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'max-age=10' });
      return res.end(JSON.stringify({ ...manager.stats(), connected: connectedUsers.size }));
    }
    res.writeHead(404); res.end();
  });

  const io = new Server(httpServer, {
    cors: { origin: config.allowedOrigins, credentials: true },
    pingInterval: 10000, pingTimeout: 8000,
  });

  const connectedUsers = new Map(); // userId -> nombre de connexions
  let lobbyTimer = null;
  const manager = new RoomManager({
    games: GAMES, persistence,
    options: {
      delays: config.delays, reconnectGraceMs: config.reconnectGraceMs, waitingSeatGraceMs: config.waitingSeatGraceMs,
      inviteTtlMs: config.inviteTtlMs, emptyRoomTtlMs: config.emptyRoomTtlMs ?? 120000,
    },
    onLobbyChange: () => {
      if (lobbyTimer) return;
      lobbyTimer = setTimeout(() => { lobbyTimer = null; io.to('lobby').emit('lobby:rooms', { rooms: manager.list(), stats: manager.stats() }); }, 300);
    },
  });

  io.use((socket, next) => {
    const user = auth.verify(socket.handshake.auth && socket.handshake.auth.token, config.secret);
    if (!user) return next(new Error('unauthorized'));
    socket.data.user = user;
    next();
  });

  io.on('connection', (socket) => {
    const user = socket.data.user;
    connectedUsers.set(user.id, (connectedUsers.get(user.id) || 0) + 1);
    const reply = (cb, value) => { if (typeof cb === 'function') cb(value); };
    const currentRoom = () => (socket.data.roomId ? manager.get(socket.data.roomId) : null);
    const safe = (fn) => (payload, cb) => {
      if (typeof payload === 'function') { cb = payload; payload = {}; }
      try { reply(cb, fn(payload || {})); } catch (e) { logger.error(e); reply(cb, { ok: false, error: 'server_error' }); }
    };
    const leaveOtherRoom = (keepId) => {
      const r = manager.roomOf(user.id);
      if (r && r.id !== keepId) r.leave(user.id);
    };

    socket.emit('hello', { user: { id: user.id, name: user.name, guest: user.guest } });

    socket.on('lobby:subscribe', safe(() => {
      socket.join('lobby');
      const mine = manager.roomOf(user.id);
      return { ok: true, rooms: manager.list(), stats: manager.stats(), currentRoom: mine ? mine.info() : null };
    }));

    socket.on('room:create', safe((p) => {
      leaveOtherRoom();
      const res = manager.create(user, p);
      if (!res.ok) return res;
      res.room.attach(res.room.seats[0], socket);
      if (res.room.settings.mode === 'training') res.room.startMatch();
      return { ok: true, roomId: res.room.id };
    }));

    socket.on('room:quick', safe((p) => {
      if (user.guest) return { ok: false, error: 'account_required' };
      leaveOtherRoom();
      const res = manager.quick(user, p);
      if (!res.ok) return res;
      if (res.created) { res.room.attach(res.room.seats[0], socket); return { ok: true, roomId: res.room.id, created: true }; }
      const j = res.room.join(user, socket);
      return j.ok ? { ok: true, roomId: res.room.id } : j;
    }));

    socket.on('room:join', safe((p) => {
      const room = p.invite ? manager.findByInvite(p.invite) : manager.get(p.roomId);
      if (!room) return { ok: false, error: p.invite ? 'invite_invalid' : 'table_not_found' };
      leaveOtherRoom(room.id);
      const res = room.join(user, socket, { invite: p.invite });
      return res.ok ? { ...res, roomId: room.id } : res;
    }));

    socket.on('room:leave', safe(() => {
      const room = manager.roomOf(user.id);
      return room ? room.leave(user.id) : { ok: true };
    }));

    socket.on('room:start', safe((p) => { const r = currentRoom(); return r ? r.start(user.id, { fillWithBots: !!p.fillWithBots }) : { ok: false, error: 'no_table' }; }));
    socket.on('room:rematch', safe(() => { const r = currentRoom(); return r ? r.rematch(user.id) : { ok: false, error: 'no_table' }; }));
    socket.on('room:invite', safe(() => { const r = currentRoom(); return r ? r.createInvite(user.id) : { ok: false, error: 'no_table' }; }));
    socket.on('room:invite_revoke', safe((p) => { const r = currentRoom(); return r ? r.revokeInvite(user.id, p.token) : { ok: false, error: 'no_table' }; }));

    socket.on('game:bid', safe((p) => { const r = currentRoom(); return r ? r.action(user.id, { ...p, type: 'bid' }) : { ok: false, error: 'no_table' }; }));
    socket.on('game:play_card', safe((p) => { const r = currentRoom(); return r ? r.action(user.id, { ...p, type: 'play' }) : { ok: false, error: 'no_table' }; }));
    socket.on('game:next', safe(() => { const r = currentRoom(); return r ? r.next(user.id) : { ok: false, error: 'no_table' }; }));

    socket.on('chat:send', safe((p) => { const r = currentRoom(); return r ? r.chat(user.id, p) : { ok: false, error: 'no_table' }; }));

    socket.on('report:create', safe((p) => {
      const r = currentRoom();
      if (!r || !r.seatOf(user.id)) return { ok: false, error: 'no_table' };
      if (user.guest) return { ok: false, error: 'account_required' };
      const target = r.seats[Number(p.seat)];
      if (!target || target.kind !== 'human' || target.user.id === user.id) return { ok: false, error: 'invalid_target' };
      if (!REPORT_REASONS.includes(p.reason)) return { ok: false, error: 'invalid_reason' };
      persistence.report(r, user, target.user, p.reason, String(p.comment || '').slice(0, 500));
      return { ok: true };
    }));

    socket.on('disconnect', () => {
      const n = (connectedUsers.get(user.id) || 1) - 1;
      if (n <= 0) connectedUsers.delete(user.id); else connectedUsers.set(user.id, n);
      const r = currentRoom();
      if (r) r.detach(socket);
    });
  });

  return {
    io, httpServer, manager, persistence,
    listen: (port = config.port, host = config.host) => new Promise((resolve) => httpServer.listen(port, host, () => resolve(httpServer.address()))),
    close: () => new Promise((resolve) => { io.close(); httpServer.close(() => resolve()); }),
  };
}

module.exports = { createGameServer };
