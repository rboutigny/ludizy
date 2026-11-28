'use strict';
/**
 * Robots de belote. Ils ne reçoivent que la vue privée de leur siège (privateState) :
 * leur main, les cartes déjà jouées et le pli en cours. Aucun accès aux mains cachées.
 *
 * Niveaux : 'debutant' (règles + stratégie simple), 'intermediaire' (mémorise les cartes jouées).
 * 'expert' utilise pour l'instant la logique intermédiaire (estimation et jeu d'équipe à venir).
 */
const R = require('./rules');

const LEVELS = ['debutant', 'intermediaire', 'expert'];

function chooseAction(view, level = 'intermediaire', rng = Math.random) {
  if (!view.legal || !view.legal.length) return null;
  if (view.phase === 'bidding') return { type: 'bid', suit: chooseBid(view, level) };
  return { type: 'play', card: level === 'debutant' ? playBeginner(view, rng) : playIntermediate(view) };
}

/* ---------- Enchères ---------- */
function evalSuit(cards, suit) {
  const W = { J: 4.5, 9: 3, A: 2, 10: 1.5, K: 1, Q: 1, 8: 0.6, 7: 0.6 };
  let s = 0; let n = 0;
  for (const c of cards) {
    const cs = R.suitOf(c); const cr = R.rankOf(c);
    if (cs === suit) { n++; s += W[cr]; }
    else if (cr === 'A') s += 1.5;
    else if (cr === '10' && cards.includes('A' + cs)) s += 0.6;
  }
  if (n >= 3) s += 1;
  if (n >= 4) s += 1;
  return n >= 2 ? s : 0;
}

function chooseBid(view, level) {
  const allowed = view.legal.map((a) => a.suit).filter(Boolean);
  const cards = view.hand.concat([view.turned]);
  const threshold = level === 'debutant' ? 9 : 8;
  let best = null; let bv = 0;
  for (const s of allowed) {
    const v = evalSuit(cards, s);
    if (v > bv) { bv = v; best = s; }
  }
  const need = view.bidRound === 1 ? threshold : threshold + 0.5;
  return bv >= need ? best : null;
}

/* ---------- Jeu de la carte ---------- */
function ctx(view) {
  const trump = view.trump;
  const isTrump = (c) => R.suitOf(c) === trump;
  const order = (c) => (isTrump(c) ? R.TRUMP_ORDER : R.PLAIN_ORDER);
  const rIdx = (c) => order(c).indexOf(R.rankOf(c));
  const pts = (c) => R.points(c, trump);
  const played = new Set(view.played);
  const hand = view.hand;
  /** Carte maîtresse : toutes les cartes plus fortes de sa couleur sont tombées ou dans ma main. */
  const isMaster = (c) => {
    const o = order(c); const i = o.indexOf(R.rankOf(c));
    for (let j = i + 1; j < o.length; j++) {
      const k = o[j] + R.suitOf(c);
      if (!played.has(k) && !hand.includes(k)) return false;
    }
    return true;
  };
  const trumpsOut = () => R.RANKS.filter((r) => !played.has(r + trump) && !hand.includes(r + trump)).length;
  const byLow = (a, b) => (isTrump(a) - isTrump(b)) || (pts(a) - pts(b)) || (rIdx(a) - rIdx(b));
  const opponentsMayCut = (lead) => {
    let seen = 0;
    for (const r of R.RANKS) { const k = r + lead; if (played.has(k) || hand.includes(k)) seen++; }
    return seen >= 6 && trumpsOut() > 0;
  };
  return { trump, isTrump, rIdx, pts, isMaster, trumpsOut, byLow, opponentsMayCut };
}

function playBeginner(view, rng) {
  const L = view.legal.map((a) => a.card);
  if (L.length === 1) return L[0];
  const { trump, byLow } = ctx(view);
  const tr = view.trick;
  if (tr.length) {
    const lead = R.suitOf(tr[0].card);
    const w = R.trickWinner(tr, trump);
    if (w.seat % 2 !== view.seat % 2) {
      const winners = L.filter((c) => R.strength(c, lead, trump) > R.strength(w.card, lead, trump))
        .sort((a, b) => R.strength(a, lead, trump) - R.strength(b, lead, trump));
      if (winners.length) return winners[0];
    }
    return L.slice().sort(byLow)[0];
  }
  return L[Math.floor(rng() * L.length)];
}

function playIntermediate(view) {
  const L = view.legal.map((a) => a.card);
  if (L.length === 1) return L[0];
  const c = ctx(view);
  const { trump, isTrump, rIdx, pts, isMaster, trumpsOut, byLow, opponentsMayCut } = c;
  const seat = view.seat;
  const tr = view.trick;

  if (!tr.length) {
    const trumps = L.filter(isTrump);
    if (seat % 2 === view.taker % 2 && trumps.length && trumpsOut() > 0) {
      const m = trumps.filter(isMaster).sort((a, b) => rIdx(b) - rIdx(a));
      if (m.length) return m[0];
      if (seat === view.taker && trumps.length >= 3) return trumps.slice().sort((a, b) => rIdx(a) - rIdx(b))[0];
    }
    const masters = L.filter((x) => !isTrump(x) && isMaster(x)).sort((a, b) => pts(b) - pts(a));
    if (masters.length) return masters[0];
    const plain = L.filter((x) => !isTrump(x));
    if (plain.length) {
      const safe = plain.filter((x) => R.rankOf(x) !== '10' && pts(x) < 10);
      return (safe.length ? safe : plain).slice().sort(byLow)[0];
    }
    return L.slice().sort((a, b) => rIdx(a) - rIdx(b))[0];
  }

  const lead = R.suitOf(tr[0].card);
  const w = R.trickWinner(tr, trump);
  const last = tr.length === 3;
  if (w.seat % 2 === seat % 2) {
    const sure = last || (isMaster(w.card) && (isTrump(w.card) || !opponentsMayCut(lead)));
    if (sure) {
      const plain = L.filter((x) => !isTrump(x));
      if (plain.length) {
        const give = plain.filter((x) => !(isMaster(x) && R.suitOf(x) !== lead && R.rankOf(x) === 'A'));
        return (give.length ? give : plain).slice().sort((a, b) => pts(b) - pts(a) || rIdx(a) - rIdx(b))[0];
      }
    }
    return L.slice().sort(byLow)[0];
  }
  const ws = R.strength(w.card, lead, trump);
  const winners = L.filter((x) => R.strength(x, lead, trump) > ws).sort((a, b) => R.strength(a, lead, trump) - R.strength(b, lead, trump));
  if (winners.length) {
    if (last) return winners[0];
    const m = winners.filter((x) => isMaster(x) && (isTrump(x) || !opponentsMayCut(lead)));
    if (m.length) return m[0];
    if (isTrump(winners[0]) && lead !== trump) return winners[0];
    const trickPts = tr.reduce((a, e) => a + pts(e.card), 0);
    if (trickPts >= 10 && tr.length === 2) return winners[winners.length - 1];
  }
  return L.slice().sort(byLow)[0];
}

module.exports = { LEVELS, chooseAction };
