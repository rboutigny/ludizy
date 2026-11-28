'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const F = require('../src/core/fairShuffle');
const { canonicalDeck } = require('../src/games/belote/rules');

const SEED = '000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f';
const CTX = 'ludizy|test|partie-1|donne-1';

test('mélange déterministe et vérifiable', () => {
  const a = F.shuffle(canonicalDeck(), SEED, CTX);
  const b = F.shuffle(canonicalDeck(), SEED, CTX);
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, 32);
  assert.notDeepEqual(a, canonicalDeck());
  const c = F.commitment(SEED, CTX);
  assert.ok(F.verify({ seed: SEED, context: CTX, commitment: c, deck: a }, canonicalDeck()).ok);
});

test('une graine, un contexte ou un ordre modifié est détecté', () => {
  const deal = F.prepareDeal(canonicalDeck(), CTX);
  assert.ok(F.verify(deal, canonicalDeck()).ok);
  const otherSeed = deal.seed.replace(/^./, (ch) => (ch === '0' ? '1' : '0'));
  assert.equal(F.verify({ ...deal, seed: otherSeed }, canonicalDeck()).ok, false);
  assert.equal(F.verify({ ...deal, context: CTX + 'x' }, canonicalDeck()).ok, false);
  const swapped = deal.deck.slice(); [swapped[0], swapped[1]] = [swapped[1], swapped[0]];
  assert.equal(F.verify({ ...deal, deck: swapped }, canonicalDeck()).ok, false);
});

test('mélange sans biais visible (première carte, 32 000 tirages)', () => {
  const counts = new Map();
  for (let i = 0; i < 32000; i++) {
    const c = F.shuffle(canonicalDeck(), F.newSeed(), 'x')[0];
    counts.set(c, (counts.get(c) || 0) + 1);
  }
  let chi = 0;
  for (const c of canonicalDeck()) chi += ((counts.get(c) || 0) - 1000) ** 2 / 1000;
  // 31 degrés de liberté : chi² > 61 a moins d'une chance sur 1 000.
  assert.ok(chi < 61, `chi² = ${chi.toFixed(1)}`);
});

test('le vérificateur du navigateur donne exactement le même résultat', async () => {
  const src = fs.readFileSync(path.join(__dirname, '../../public/assets/js/verificateur.js'), 'utf8');
  const sandbox = { window: {}, crypto: globalThis.crypto, TextEncoder, document: undefined };
  vm.runInNewContext(src, sandbox);
  const LF = sandbox.window.LudizyFair;
  const deal = F.prepareDeal(canonicalDeck(), CTX);
  assert.equal(await LF.commitment(deal.seed, deal.context), deal.commitment);
  assert.deepEqual(Array.from(await LF.shuffle(LF.canonicalDeck(), deal.seed, deal.context)), deal.deck);
});
