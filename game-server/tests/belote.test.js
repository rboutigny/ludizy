'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const belote = require('../src/games/belote');
const bot = require('../src/games/belote/bot');
const R = require('../src/games/belote/rules');
const { prepareDeal } = require('../src/core/fairShuffle');

test('le paquet contient 32 cartes uniques', () => {
  const d = R.canonicalDeck();
  assert.equal(d.length, 32);
  assert.equal(new Set(d).size, 32);
});

test('valeurs : 152 points de cartes par donne (+10 de der = 162)', () => {
  for (const trump of R.SUITS) {
    assert.equal(R.canonicalDeck().reduce((a, c) => a + R.points(c, trump), 0), 152);
  }
});

test('obligation de fournir', () => {
  const legal = R.legalCards(['7H', 'AH', 'JS', '9D'], [{ seat: 0, card: 'KH' }], 'S', 1);
  assert.deepEqual(legal.sort(), ['7H', 'AH']);
});

test("obligation de couper quand l'adversaire est maître", () => {
  const legal = R.legalCards(['7C', 'JS', '9S'], [{ seat: 0, card: 'KH' }], 'S', 1);
  assert.deepEqual(legal.sort(), ['9S', 'JS']);
});

test('partenaire maître : on peut se défausser', () => {
  const legal = R.legalCards(['7C', 'JS'], [{ seat: 0, card: 'AH' }, { seat: 1, card: '7H' }], 'S', 2);
  assert.deepEqual(legal.sort(), ['7C', 'JS']);
});

test('surcouper si possible, sinon sous-couper', () => {
  const trick = [{ seat: 0, card: 'AH' }, { seat: 1, card: '9S' }];
  // Seat 2 est partenaire de 0 mais 1 a coupé : l'adversaire est maître, il faut surcouper avec le valet.
  assert.deepEqual(R.legalCards(['7S', 'JS', '7C'], trick, 'S', 2), ['JS']);
  // Sans atout plus fort : sous-couper.
  assert.deepEqual(R.legalCards(['7S', '8S', '7C'], trick, 'S', 2).sort(), ['7S', '8S']);
});

test("monter à l'atout quand l'atout est demandé", () => {
  assert.deepEqual(R.legalCards(['7S', 'AS', 'KH'], [{ seat: 0, card: '10S' }], 'S', 1), ['AS']);
  assert.deepEqual(R.legalCards(['7S', '8S', 'KH'], [{ seat: 0, card: 'JS' }], 'S', 1).sort(), ['7S', '8S']);
});

test('ordre des cartes : valet et neuf maîtres à l’atout', () => {
  const w = R.trickWinner([{ seat: 0, card: 'AS' }, { seat: 1, card: '9S' }, { seat: 2, card: 'JS' }, { seat: 3, card: '10S' }], 'S');
  assert.equal(w.seat, 2);
  const w2 = R.trickWinner([{ seat: 0, card: '10H' }, { seat: 1, card: 'AH' }, { seat: 2, card: 'JH' }, { seat: 3, card: '7S' }], 'S');
  assert.equal(w2.seat, 3);
});

/** Joue une partie complète entre 4 robots. Vérifie les invariants à chaque donne. */
function simulate(levels = ['intermediaire', 'debutant', 'intermediaire', 'debutant'], target = 501) {
  const st = belote.init({ target, dealer: Math.floor(Math.random() * 4) });
  const kinds = new Set();
  let guard = 0;
  while (!belote.isOver(st)) {
    assert.ok(guard++ < 50000, 'la partie doit se terminer');
    if (belote.needsDeal(st)) {
      const { deck } = prepareDeal(belote.canonicalDeck(), `test|${guard}`);
      belote.deal(st, deck);
      assert.deepEqual(st.hands.map((h) => h.length), [5, 5, 5, 5]);
      continue;
    }
    const seat = st.turn;
    const view = belote.privateState(st, seat);
    assert.equal(view.hands, undefined, 'la vue ne doit jamais contenir les autres mains');
    assert.equal(view.stock, undefined, 'la vue ne doit jamais contenir le talon');
    const action = bot.chooseAction(view, levels[seat]);
    const events = belote.applyAction(st, seat, action);
    if (action.type === 'bid' && action.suit) assert.deepEqual(st.hands.map((h) => h.length), [8, 8, 8, 8]);
    const end = events.find((e) => e.type === 'game:round_end');
    if (end) {
      const r = end.result;
      kinds.add(r.kind);
      assert.equal(r.cardPoints[0] + r.cardPoints[1], 162, 'chaque donne vaut 162 points');
      assert.equal(new Set(st.played).size, 32);
      assert.equal(st.tricks[0] + st.tricks[1], 8);
    }
  }
  assert.ok(st.scores[0] >= target || st.scores[1] >= target);
  assert.notEqual(st.scores[0], st.scores[1]);
  return { st, kinds };
}

test('simulation : 300 parties complètes entre robots, sans erreur', () => {
  const kinds = new Set();
  for (let i = 0; i < 300; i++) for (const k of simulate().kinds) kinds.add(k);
  for (const k of ['fait', 'dedans']) assert.ok(kinds.has(k), `cas « ${k} » rencontré`);
});

test('simulation : partie en 1 000 points', () => {
  const { st } = simulate(undefined, 1000);
  assert.ok(Math.max(...st.scores) >= 1000);
});

test('action refusée : hors tour, carte absente, carte interdite', () => {
  const st = belote.init({ dealer: 3 });
  belote.deal(st, belote.canonicalDeck());
  assert.throws(() => belote.applyAction(st, 1, { type: 'bid', suit: null }), /tour/);
  assert.throws(() => belote.applyAction(st, 0, { type: 'play', card: '7S' }), /moment/);
  // Premier tour : on ne peut prendre qu'à la couleur retournée.
  const other = R.SUITS.find((s) => s !== R.suitOf(st.turned));
  assert.throws(() => belote.applyAction(st, 0, { type: 'bid', suit: other }), /Enchère/);
});

test('personne ne prend : redistribution par le donneur suivant', () => {
  const st = belote.init({ dealer: 0 });
  belote.deal(st, belote.canonicalDeck());
  let events = [];
  for (let i = 0; i < 8; i++) events = belote.applyAction(st, st.turn, { type: 'bid', suit: null });
  assert.ok(events.some((e) => e.type === 'game:redeal'));
  assert.equal(st.phase, 'waiting_deal');
  assert.equal(st.dealer, 1);
});

/** Prépare un dernier pli sur mesure pour tester le décompte. */
function lastTrick({ taker = 0, trump = 'S', cardPoints, tricks, hands, belote: bel = null, litige = 0 }) {
  const st = belote.init({ dealer: 3 });
  Object.assign(st, {
    phase: 'playing', dealNo: 1, taker, trump, trickNo: 7, cardPoints, tricks, hands, turn: 0, leader: 0,
    belote: bel, litige, played: R.canonicalDeck().filter((c) => !hands.flat().includes(c)),
  });
  let events = [];
  for (let s = 0; s < 4; s++) events = events.concat(belote.applyAction(st, s, { type: 'play', card: hands[s][0] }));
  return { st, res: events.find((e) => e.type === 'game:round_end').result };
}

test('décompte : contrat rempli avec belote', () => {
  // Dernier pli : 7H 8H 9H 10H, gagné par 3 (10H) => +10 pts +10 der pour l'équipe 1.
  const { res } = lastTrick({ cardPoints: [100, 42], tricks: [5, 2], hands: [['7H'], ['8H'], ['9H'], ['10H']], belote: { seat: 0, said: 2 } });
  assert.equal(res.kind, 'fait');
  assert.deepEqual(res.cardPoints, [100, 62]);
  assert.deepEqual(res.add, [120, 62]);
});

test('décompte : dedans, la défense marque 162', () => {
  const { res } = lastTrick({ cardPoints: [60, 82], tricks: [3, 4], hands: [['7H'], ['8H'], ['9H'], ['10H']] });
  assert.equal(res.kind, 'dedans');
  assert.deepEqual(res.add, [0, 162]);
});

test('décompte : capot à 250', () => {
  const { res } = lastTrick({ cardPoints: [142, 0], tricks: [7, 0], hands: [['10H'], ['8H'], ['9H'], ['7H']] });
  assert.equal(res.kind, 'capot');
  assert.deepEqual(res.add, [250, 0]);
});

test('décompte : litige 81-81 reporté puis gagné à la donne suivante', () => {
  const { st, res } = lastTrick({ cardPoints: [81, 61], tricks: [4, 3], hands: [['7H'], ['8H'], ['9H'], ['10H']] });
  assert.equal(res.kind, 'litige');
  assert.deepEqual(res.cardPoints, [81, 81]);
  assert.equal(st.litige, 81);
  assert.deepEqual(res.add, [0, 81]);
  // Donne suivante gagnée par l'équipe 0 : elle récupère les 81 points en litige.
  Object.assign(st, { phase: 'playing', taker: 0, trump: 'S', trickNo: 7, cardPoints: [132, 10], tricks: [6, 1],
    hands: [['10H'], ['8H'], ['9H'], ['7H']], turn: 0, trick: [] });
  let ev = [];
  for (let s = 0; s < 4; s++) ev = ev.concat(belote.applyAction(st, s, { type: 'play', card: st.hands[s][0] }));
  const r2 = ev.find((e) => e.type === 'game:round_end').result;
  assert.equal(r2.litigeWon, 0);
  assert.equal(r2.add[0], 152 + 81);
  assert.equal(st.litige, 0);
});

test('le robot ne voit que sa propre main', () => {
  const st = belote.init({ dealer: 0 });
  belote.deal(st, prepareDeal(belote.canonicalDeck(), 'robot').deck);
  const view = belote.privateState(st, 1);
  const json = JSON.stringify(view);
  for (const s of [0, 2, 3]) for (const c of st.hands[s]) assert.ok(!view.hand.includes(c));
  for (const c of st.stock) assert.ok(!json.includes(`"${c}"`) || view.played.includes(c) || c === st.turned, 'talon caché');
});
