'use strict';
/** Tests d'intégration : vrais clients Socket.IO contre le serveur de jeu. */
const test = require('node:test');
const assert = require('node:assert/strict');
const { io: connect } = require('socket.io-client');
const { createGameServer } = require('../src/server');
const auth = require('../src/core/auth');

const SECRET = 'secret-de-test-0123456789abcdef0123456789';
const token = (sub, name, extra = {}) => auth.sign({ sub, name, iat: 0, exp: Math.floor(Date.now() / 1000) + 600, ...extra }, SECRET);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function startServer(overrides = {}) {
  const server = createGameServer({
    secret: SECRET, allowedOrigins: ['http://localhost'], db: null,
    delays: { bot: 1, trick: 1, nextDeal: 5, redeal: 1 },
    reconnectGraceMs: 80, waitingSeatGraceMs: 200, inviteTtlMs: 60000, emptyRoomTtlMs: 500,
    ...overrides,
  }, { logger: { error: () => {} } });
  const addr = await server.listen(0, '127.0.0.1');
  return { server, url: `http://127.0.0.1:${addr.port}` };
}

/** Client de test : garde la dernière vue reçue et sait jouer un coup légal. */
function client(url, tok) {
  const sock = connect(url, { auth: { token: tok }, transports: ['websocket'], forceNew: true, reconnection: false });
  const c = { sock, view: null, seq: 0, payloads: [], room: null, chats: [], ended: false, n: 0 };
  const onUpdate = (p) => { c.view = p.view; c.seq = p.seq; c.payloads.push(p); if (p.events?.some((e) => e.type === 'game:end')) c.ended = true; };
  sock.on('game:update', onUpdate);
  sock.on('game:reconnect', onUpdate);
  sock.on('room:state', (r) => { c.room = r; });
  sock.on('chat:message', (m) => c.chats.push(m));
  c.req = (ev, data) => new Promise((res) => sock.emit(ev, data || {}, res));
  c.ready = new Promise((res, rej) => { sock.on('connect', res); sock.on('connect_error', rej); });
  /** Joue la première action autorisée si c'est son tour. */
  c.act = async () => {
    const v = c.view;
    if (!v || !v.legal || !v.legal.length) return null;
    const a = v.legal[v.legal.length - 1];
    const ev = a.type === 'bid' ? 'game:bid' : 'game:play_card';
    return c.req(ev, { ...a, seq: c.seq, actionId: `a${++c.n}` });
  };
  return c;
}

async function until(fn, ms = 8000) {
  const t0 = Date.now();
  while (!(await fn())) {
    if (Date.now() - t0 > ms) throw new Error('délai dépassé');
    await wait(5);
  }
}

test("connexion refusée sans jeton valide", async () => {
  const { server, url } = await startServer();
  const c = client(url, 'faux.jeton');
  await assert.rejects(c.ready, /unauthorized/);
  c.sock.close();
  await server.close();
});

test('entraînement : un invité joue une partie complète contre 3 robots', async () => {
  const { server, url } = await startServer();
  const c = client(url, token('g_abc', 'Invité', { guest: true }));
  await c.ready;
  const r = await c.req('room:create', { mode: 'training', target: 501, level: 'debutant' });
  assert.ok(r.ok, JSON.stringify(r));
  await until(async () => {
    if (c.ended) return true;
    if (c.view && c.view.phase === 'deal_end') await c.req('game:next');
    else await c.act();
    return false;
  }, 20000);
  const last = c.payloads.at(-1);
  assert.equal(last.view.phase, 'finished');
  assert.ok(Math.max(...last.view.scores) >= 501);
  // Chaque donne a été révélée et l'engagement correspondait.
  const { verify } = require('../src/core/fairShuffle');
  const { canonicalDeck } = require('../src/games/belote/rules');
  const reveals = c.payloads.flatMap((p) => p.events).filter((e) => e.type === 'game:shuffle_reveal');
  const commits = c.payloads.flatMap((p) => p.events).filter((e) => e.type === 'game:shuffle_commit');
  assert.ok(reveals.length >= 1);
  assert.equal(reveals.length, commits.length);
  for (const rv of reveals) {
    const cm = commits.find((x) => x.context === rv.context);
    assert.equal(cm.commitment, rv.commitment);
    assert.ok(verify(rv, canonicalDeck()).ok);
  }
  c.sock.close();
  await server.close();
});

test('un invité ne peut pas créer de table multijoueur', async () => {
  const { server, url } = await startServer();
  const c = client(url, token('g_x', 'Invité', { guest: true }));
  await c.ready;
  assert.equal((await c.req('room:create', { mode: 'public' })).error, 'account_required');
  assert.equal((await c.req('room:quick', {})).error, 'account_required');
  c.sock.close();
  await server.close();
});

test('table privée : invitation par lien, 4 humains, sécurité des actions', async () => {
  const { server, url } = await startServer();
  const names = ['Richard', 'Annie', 'Paul', 'Lucie'];
  const cs = names.map((n, i) => client(url, token(String(i + 1), n)));
  await Promise.all(cs.map((c) => c.ready));
  const [host, ...others] = cs;
  const created = await host.req('room:create', { mode: 'private', name: 'Entre amis', target: 501, level: 'intermediaire', thinkTime: 30 });
  assert.ok(created.ok);

  // Sans invitation : refusé.
  assert.equal((await others[0].req('room:join', { roomId: created.roomId })).error, 'invite_invalid');
  // Seul l'hôte crée un lien.
  const inv = await host.req('room:invite');
  assert.ok(inv.ok && inv.token.length >= 20);

  // Lien révoqué : refusé ; nouveau lien : accepté.
  await host.req('room:invite_revoke', { token: inv.token });
  assert.equal((await others[0].req('room:join', { invite: inv.token })).error, 'invite_invalid');
  const inv2 = await host.req('room:invite');
  for (const o of others) assert.ok((await o.req('room:join', { invite: inv2.token })).ok);

  // Table complète : la partie démarre seule.
  await until(() => cs.every((c) => c.view && c.view.phase === 'bidding'));

  // Personne ne reçoit la main d'un autre joueur.
  for (const c of cs) {
    const p = c.payloads.at(-1);
    assert.equal(p.view.hand.length, 5);
    for (const other of cs) if (other !== c) for (const card of other.view.hand) assert.ok(!JSON.stringify(p).includes(`"${card}"`) || p.view.played.includes(card));
  }

  // Un 5e joueur ne peut plus entrer.
  const fifth = client(url, token('5', 'Jean'));
  await fifth.ready;
  assert.equal((await fifth.req('room:join', { invite: inv2.token })).error, 'table_started');

  const turnClient = () => cs.find((c) => c.view.turn === c.view.seat);
  const notTurn = () => cs.find((c) => c.view.turn !== c.view.seat);

  // Action hors tour refusée.
  const bad = await notTurn().req('game:bid', { suit: null, seq: notTurn().seq, actionId: 'x1' });
  assert.equal(bad.ok, false);

  // Numéro de séquence périmé refusé.
  const t = turnClient();
  assert.equal((await t.req('game:bid', { suit: null, seq: t.seq - 1, actionId: 'old' })).error, 'stale');

  // Doublon : la même action envoyée deux fois n'est appliquée qu'une fois.
  const seqBefore = t.seq;
  const first = await t.req('game:bid', { suit: null, seq: t.seq, actionId: 'dup' });
  const again = await t.req('game:bid', { suit: null, seq: seqBefore, actionId: 'dup' });
  assert.ok(first.ok);
  assert.ok(again.duplicate);
  await until(() => cs.every((c) => c.seq === seqBefore + 1));

  // Chat : messages rapides et libres, anti-spam.
  assert.ok((await host.req('chat:send', { quick: 'Bonne partie' })).ok);
  assert.equal((await host.req('chat:send', { quick: 'Message inventé' })).error, 'invalid');
  for (let i = 0; i < 4; i++) await host.req('chat:send', { text: `salut ${i}` });
  assert.equal((await host.req('chat:send', { text: 'encore' })).error, 'too_fast');
  await until(() => others.every((o) => o.chats.length === 5));

  // Déconnexion d'un joueur : place gardée puis robot temporaire identifié, reprise à la reconnexion.
  const leaver = others[1];
  const seatIdx = leaver.view.seat;
  leaver.sock.close();
  await until(() => host.room && host.room.seats[seatIdx].substitute === true);
  const back = client(url, token('3', 'Paul'));
  await back.ready;
  const rj = await back.req('room:join', { roomId: created.roomId });
  assert.ok(rj.ok && rj.reconnected);
  await until(() => back.view && back.view.seat === seatIdx && back.view.hand);
  await until(() => host.room.seats[seatIdx].substitute === false);
  cs[2] = back;

  // Abandon volontaire : un robot prend définitivement la place.
  const quitter = cs[3];
  const qSeat = quitter.view.seat;
  assert.ok((await quitter.req('room:leave')).ok);
  await until(() => host.room.seats[qSeat].abandoned === true && host.room.seats[qSeat].isBot);

  for (const c of [...cs, fifth]) c.sock.close();
  await server.close();
});

test('partie rapide : regroupe les joueurs du même niveau', async () => {
  const { server, url } = await startServer();
  const a = client(url, token('11', 'Alice'));
  const b = client(url, token('12', 'Bruno'));
  const e = client(url, token('13', 'Eva'));
  await Promise.all([a.ready, b.ready, e.ready]);
  const ra = await a.req('room:quick', { level: 'debutant' });
  const rb = await b.req('room:quick', { level: 'debutant' });
  const re = await e.req('room:quick', { level: 'expert' });
  assert.equal(ra.roomId, rb.roomId);
  assert.notEqual(ra.roomId, re.roomId);
  const lobby = await e.req('lobby:subscribe');
  assert.equal(lobby.rooms.length, 2);
  assert.deepEqual(lobby.rooms.map((r) => r.level).sort(), ['debutant', 'expert']);
  // L'hôte complète avec des robots et lance la partie.
  assert.ok((await a.req('room:start', { fillWithBots: true })).ok);
  await until(() => a.view && b.view && a.view.phase === 'bidding');
  assert.equal(a.room.seats.filter((s) => s.isBot).length, 2);
  for (const c of [a, b, e]) c.sock.close();
  await server.close();
});
