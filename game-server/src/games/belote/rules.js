'use strict';
/**
 * Belote classique : cartes, valeurs et obligations de jeu.
 * Règlement retenu (à valider, voir documentation/regles-belote.md) :
 * prise en 2 tours, fournir, couper sauf si le partenaire est maître, surcouper ou sous-couper,
 * monter à l'atout, belote-rebelote 20, dix de der, dedans, capot 250, litige reporté.
 * Une carte est une chaîne « rang + couleur » : '7S', '10H', 'JD', 'AC'.
 */

const SUITS = ['S', 'H', 'C', 'D'];            // pique, cœur, trèfle, carreau
const RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const TRUMP_ORDER = ['7', '8', 'Q', 'K', '10', 'A', '9', 'J'];
const PLAIN_ORDER = ['7', '8', '9', 'J', 'Q', 'K', '10', 'A'];
const TRUMP_POINTS = { J: 20, 9: 14, A: 11, 10: 10, K: 4, Q: 3, 8: 0, 7: 0 };
const PLAIN_POINTS = { A: 11, 10: 10, K: 4, Q: 3, J: 2, 9: 0, 8: 0, 7: 0 };
const SUIT_NAMES = { S: 'pique', H: 'cœur', C: 'trèfle', D: 'carreau' };

const suitOf = (c) => c.slice(-1);
const rankOf = (c) => c.slice(0, -1);

function canonicalDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push(r + s);
  return d;
}

function isCard(c) {
  return typeof c === 'string' && SUITS.includes(suitOf(c)) && RANKS.includes(rankOf(c));
}

function points(card, trump) {
  return suitOf(card) === trump ? TRUMP_POINTS[rankOf(card)] : PLAIN_POINTS[rankOf(card)];
}

/** Force d'une carte dans un pli : atout > couleur demandée > le reste (-1). */
function strength(card, lead, trump) {
  if (suitOf(card) === trump) return 100 + TRUMP_ORDER.indexOf(rankOf(card));
  if (suitOf(card) === lead) return PLAIN_ORDER.indexOf(rankOf(card));
  return -1;
}

/** trick : [{ seat, card }] dans l'ordre joué. */
function trickWinner(trick, trump) {
  const lead = suitOf(trick[0].card);
  let best = trick[0];
  for (const e of trick) if (strength(e.card, lead, trump) > strength(best.card, lead, trump)) best = e;
  return best;
}

/** Cartes autorisées pour `seat` qui tient `hand`, compte tenu du pli en cours. */
function legalCards(hand, trick, trump, seat) {
  if (!trick.length) return hand.slice();
  const lead = suitOf(trick[0].card);
  const follow = hand.filter((c) => suitOf(c) === lead);
  const trumpsInTrick = trick.filter((e) => suitOf(e.card) === trump);
  const topTrump = trumpsInTrick.length ? Math.max(...trumpsInTrick.map((e) => strength(e.card, lead, trump))) : -1;

  if (lead === trump) {
    if (!follow.length) return hand.slice();
    const higher = follow.filter((c) => strength(c, lead, trump) > topTrump);
    return higher.length ? higher : follow;                     // monter à l'atout si possible
  }
  if (follow.length) return follow;                             // fournir
  const winner = trickWinner(trick, trump);
  if (winner.seat % 2 === seat % 2) return hand.slice();         // partenaire maître : libre
  const trumps = hand.filter((c) => suitOf(c) === trump);
  if (!trumps.length) return hand.slice();                      // ni couleur ni atout : défausse
  if (topTrump < 0) return trumps;                              // couper
  const over = trumps.filter((c) => strength(c, lead, trump) > topTrump);
  return over.length ? over : trumps;                           // surcouper, sinon sous-couper
}

function cardName(c) {
  const n = { 7: 'Sept', 8: 'Huit', 9: 'Neuf', 10: 'Dix', J: 'Valet', Q: 'Dame', K: 'Roi', A: 'As' };
  return `${n[rankOf(c)]} de ${SUIT_NAMES[suitOf(c)]}`;
}

module.exports = {
  SUITS, RANKS, TRUMP_ORDER, PLAIN_ORDER, TRUMP_POINTS, PLAIN_POINTS, SUIT_NAMES,
  suitOf, rankOf, canonicalDeck, isCard, points, strength, trickWinner, legalCards, cardName,
};
