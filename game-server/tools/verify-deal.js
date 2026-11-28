'use strict';
/**
 * Vérifie une donne révélée en ligne de commande :
 *   node tools/verify-deal.js <graine> <contexte> <engagement>
 */
const { verify } = require('../src/core/fairShuffle');
const { canonicalDeck } = require('../src/games/belote/rules');

const [seed, context, commitment] = process.argv.slice(2);
if (!seed || !context || !commitment) {
  console.error('Usage : node tools/verify-deal.js <graine> <contexte> <engagement>');
  process.exit(2);
}
const res = verify({ seed, context, commitment }, canonicalDeck());
if (!res.ok) { console.error('ÉCHEC :', res.reason); process.exit(1); }
console.log('Donne vérifiée. Ordre des cartes :');
console.log(res.deck.join(' '));
