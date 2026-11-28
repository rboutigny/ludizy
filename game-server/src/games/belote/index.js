'use strict';
/**
 * Module de jeu « belote » : respecte le contrat commun des jeux (src/core/gameContract.js).
 * Le module est pur : il ne connaît ni les sockets ni le temps ; il reçoit un état et des actions,
 * et renvoie des événements publics. Le paquet mélangé lui est fourni par la table (distribution vérifiable).
 *
 * Phases : waiting_deal → bidding → playing → deal_end → (waiting_deal …) → finished
 * Joueurs : sièges 0..3, équipes {0,2} et {1,3}. Le jeu tourne 0 → 1 → 2 → 3.
 */
const R = require('./rules');

class IllegalAction extends Error {
  constructor(message) { super(message); this.code = 'illegal_action'; }
}

const meta = {
  id: 'belote',
  name: 'Belote classique',
  minPlayers: 4,
  maxPlayers: 4,
  rulesetVersion: 'belote-classique-1',
};

function init(settings = {}) {
  const target = [501, 1000].includes(Number(settings.target)) ? Number(settings.target) : 501;
  const dealer = Number.isInteger(settings.dealer) ? settings.dealer % 4 : 0;
  return {
    rulesetVersion: meta.rulesetVersion,
    target, dealer, scores: [0, 0], litige: 0, dealNo: 0,
    phase: 'waiting_deal',
    hands: [[], [], [], []], turned: null, stock: [],
    bidRound: 0, bids: [], turn: null, taker: null, trump: null,
    trick: [], leader: null, trickNo: 0, tricks: [0, 0], cardPoints: [0, 0], played: [],
    belote: null, lastTrick: null, der: null, history: [], winner: null,
  };
}

function needsDeal(state) {
  return state.phase === 'waiting_deal' || state.phase === 'deal_end';
}

/** Distribue un paquet de 32 cartes déjà mélangé : 3 puis 2 cartes, puis la retourne. */
function deal(state, deck) {
  if (!needsDeal(state)) throw new IllegalAction('Une donne est déjà en cours');
  const canon = R.canonicalDeck();
  if (!Array.isArray(deck) || deck.length !== 32 || new Set(deck).size !== 32 || !deck.every((c) => canon.includes(c))) {
    throw new Error('Paquet invalide : 32 cartes uniques attendues');
  }
  Object.assign(state, {
    dealNo: state.dealNo + 1, phase: 'bidding', hands: [[], [], [], []], turned: null, stock: [],
    bidRound: 1, bids: [], taker: null, trump: null, trick: [], trickNo: 0, tricks: [0, 0],
    cardPoints: [0, 0], played: [], belote: null, lastTrick: null, der: null,
  });
  let k = 0;
  for (const n of [3, 2]) {
    for (let i = 1; i <= 4; i++) {
      const p = (state.dealer + i) % 4;
      for (let j = 0; j < n; j++) state.hands[p].push(deck[k++]);
    }
  }
  state.turned = deck[k++];
  state.stock = deck.slice(k);
  state.turn = (state.dealer + 1) % 4;
  return [{ type: 'game:deal', dealNo: state.dealNo, dealer: state.dealer, turned: state.turned }];
}

function legalActions(state, seat) {
  if (state.turn !== seat) return [];
  if (state.phase === 'bidding') {
    const turnedSuit = R.suitOf(state.turned);
    const suits = state.bidRound === 1 ? [turnedSuit] : R.SUITS.filter((s) => s !== turnedSuit);
    return [{ type: 'bid', suit: null }, ...suits.map((s) => ({ type: 'bid', suit: s }))];
  }
  if (state.phase === 'playing') {
    return R.legalCards(state.hands[seat], state.trick, state.trump, seat).map((card) => ({ type: 'play', card }));
  }
  return [];
}

function applyAction(state, seat, action) {
  if (!action || typeof action !== 'object') throw new IllegalAction('Action invalide');
  if (state.turn !== seat) throw new IllegalAction("Ce n'est pas votre tour");
  if (action.type === 'bid' && state.phase === 'bidding') return applyBid(state, seat, action.suit ?? null);
  if (action.type === 'play' && state.phase === 'playing') return applyPlay(state, seat, action.card);
  throw new IllegalAction('Action impossible à ce moment de la partie');
}

function applyBid(state, seat, suit) {
  const ok = legalActions(state, seat).some((a) => a.suit === suit);
  if (!ok) throw new IllegalAction('Enchère non autorisée');
  const events = [{ type: 'game:bid', seat, round: state.bidRound, suit }];
  state.bids.push({ seat, round: state.bidRound, suit });

  if (suit) {
    state.taker = seat;
    state.trump = suit;
    // Fin de la distribution : le preneur reçoit la retournée + 2 cartes, les autres 3.
    state.hands[seat].push(state.turned);
    state.turned = null;
    let k = 0;
    for (let i = 1; i <= 4; i++) {
      const p = (state.dealer + i) % 4;
      const n = p === seat ? 2 : 3;
      for (let j = 0; j < n; j++) state.hands[p].push(state.stock[k++]);
    }
    state.stock = [];
    for (let p = 0; p < 4; p++) {
      const h = state.hands[p];
      if (h.includes('K' + suit) && h.includes('Q' + suit)) state.belote = { seat: p, said: 0 };
    }
    state.phase = 'playing';
    state.leader = (state.dealer + 1) % 4;
    state.turn = state.leader;
    events.push({ type: 'game:trump', taker: seat, trump: suit });
    return events;
  }

  const passesThisRound = state.bids.filter((b) => b.round === state.bidRound).length;
  if (passesThisRound < 4) {
    state.turn = (seat + 1) % 4;
    return events;
  }
  if (state.bidRound === 1) {
    state.bidRound = 2;
    state.turn = (state.dealer + 1) % 4;
    return events;
  }
  // Personne ne prend : nouvelle donne, le donneur suivant distribue.
  state.phase = 'waiting_deal';
  state.turn = null;
  state.hands = [[], [], [], []];
  state.turned = null;
  state.stock = [];
  state.dealer = (state.dealer + 1) % 4;
  events.push({ type: 'game:redeal', nextDealer: state.dealer });
  return events;
}

function applyPlay(state, seat, card) {
  if (!R.isCard(card) || !state.hands[seat].includes(card)) throw new IllegalAction("Vous n'avez pas cette carte");
  const legal = R.legalCards(state.hands[seat], state.trick, state.trump, seat);
  if (!legal.includes(card)) throw new IllegalAction('Carte non autorisée');

  const events = [];
  state.hands[seat] = state.hands[seat].filter((c) => c !== card);
  state.trick.push({ seat, card });
  state.played.push(card);
  events.push({ type: 'game:play_card', seat, card });

  if (state.belote && state.belote.seat === seat && R.suitOf(card) === state.trump && ['K', 'Q'].includes(R.rankOf(card))) {
    state.belote.said++;
    events.push({ type: 'game:belote', seat, word: state.belote.said === 1 ? 'Belote' : 'Rebelote' });
  }

  if (state.trick.length < 4) {
    state.turn = (seat + 1) % 4;
    return events;
  }

  const winner = R.trickWinner(state.trick, state.trump).seat;
  const team = winner % 2;
  const pts = state.trick.reduce((a, e) => a + R.points(e.card, state.trump), 0);
  state.tricks[team]++;
  state.cardPoints[team] += pts;
  state.trickNo++;
  if (state.trickNo === 8) { state.cardPoints[team] += 10; state.der = team; }
  state.lastTrick = { cards: state.trick.slice(), winner };
  events.push({ type: 'game:trick_end', trickNo: state.trickNo, winner, cards: state.trick.slice(), points: pts });
  state.trick = [];
  state.leader = winner;
  state.turn = winner;

  if (state.trickNo === 8) events.push(...scoreDeal(state));
  return events;
}

function scoreDeal(state) {
  const T = state.taker % 2;
  const D = 1 - T;
  const bel = [0, 0];
  if (state.belote) bel[state.belote.seat % 2] = 20;
  const res = {
    dealNo: state.dealNo, taker: state.taker, trump: state.trump, cardPoints: state.cardPoints.slice(),
    der: state.der, belote: bel.slice(), add: [0, 0], kind: '', litigeIn: state.litige, litigeWon: null, litigeAmount: 0,
  };
  let winTeam = null;
  if (state.tricks[T] === 8) { res.kind = 'capot'; res.add[T] = 250 + bel[T]; res.add[D] = bel[D]; winTeam = T; }
  else if (state.tricks[D] === 8) { res.kind = 'capot_defense'; res.add[D] = 250 + bel[D]; res.add[T] = bel[T]; winTeam = D; }
  else {
    const t = state.cardPoints[T] + bel[T];
    const d = state.cardPoints[D] + bel[D];
    if (t > d) { res.kind = 'fait'; res.add[T] = t; res.add[D] = d; winTeam = T; }
    else if (t < d) { res.kind = 'dedans'; res.add[D] = 162 + bel[D]; res.add[T] = bel[T]; winTeam = D; }
    else { res.kind = 'litige'; res.add[D] = d; res.add[T] = bel[T]; state.litige += state.cardPoints[T]; }
  }
  if (winTeam !== null && state.litige > 0) {
    res.add[winTeam] += state.litige; res.litigeWon = winTeam; res.litigeAmount = state.litige; state.litige = 0;
  }
  state.scores[0] += res.add[0];
  state.scores[1] += res.add[1];
  res.total = state.scores.slice();
  state.history.push(res);
  state.turn = null;
  state.dealer = (state.dealer + 1) % 4;

  const events = [{ type: 'game:round_end', result: res }, { type: 'game:score_update', scores: state.scores.slice() }];
  const [a, b] = state.scores;
  if ((a >= state.target || b >= state.target) && a !== b) {
    state.phase = 'finished';
    state.winner = a > b ? 0 : 1;
    events.push({ type: 'game:end', result: result(state) });
  } else {
    state.phase = 'deal_end';
  }
  return events;
}

function isOver(state) { return state.phase === 'finished'; }

function result(state) {
  return { winnerTeam: state.winner, scores: state.scores.slice(), deals: state.history.length, history: state.history };
}

/** Ce que tout le monde peut voir. Ne contient jamais les mains ni le talon. */
function publicState(state) {
  return {
    rulesetVersion: state.rulesetVersion, phase: state.phase, target: state.target, dealer: state.dealer,
    scores: state.scores.slice(), litige: state.litige, dealNo: state.dealNo, turned: state.turned,
    bidRound: state.bidRound, bids: state.bids.slice(), turn: state.turn, taker: state.taker, trump: state.trump,
    trick: state.trick.slice(), leader: state.leader, trickNo: state.trickNo, tricks: state.tricks.slice(),
    handCounts: state.hands.map((h) => h.length), played: state.played.slice(), lastTrick: state.lastTrick,
    belote: state.belote && state.belote.said > 0 ? { ...state.belote } : null,
    history: state.history, winner: state.winner,
  };
}

/** Vue d'un joueur : l'état public + sa main + ses actions autorisées. */
function privateState(state, seat) {
  return { ...publicState(state), seat, hand: state.hands[seat].slice(), legal: legalActions(state, seat) };
}

module.exports = {
  meta, IllegalAction, init, needsDeal, deal, legalActions, applyAction, publicState, privateState, isOver, result,
  canonicalDeck: R.canonicalDeck, rules: R,
};
