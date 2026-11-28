'use strict';
/**
 * Distribution vérifiable (cahier des charges §17), protocole « ludizy-shuffle-v1 ».
 *
 * 1. Avant la donne, le serveur tire une graine secrète de 32 octets (crypto.randomBytes).
 * 2. Il publie l'engagement : SHA-256("ludizy-shuffle-v1|" + contexte + "|" + graine en hexadécimal).
 *    Le contexte est unique pour chaque donne (table, partie, numéro de donne).
 * 3. Le paquet canonique est mélangé par Fisher-Yates. Les tirages viennent d'un flux d'octets
 *    HMAC-SHA256(clé = graine, message = contexte + "|" + compteur) ; chaque entier 32 bits est
 *    tiré par rejet pour rester sans biais.
 * 4. Après la donne, la graine est révélée : n'importe qui peut recalculer l'engagement et l'ordre
 *    des cartes (voir public/assets/js/verificateur.js, même algorithme dans le navigateur).
 */
const crypto = require('crypto');

const PROTOCOL = 'ludizy-shuffle-v1';

function sha256hex(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function newSeed() {
  return crypto.randomBytes(32).toString('hex');
}

function commitment(seedHex, context) {
  return sha256hex(`${PROTOCOL}|${context}|${seedHex}`);
}

class ByteStream {
  constructor(seedHex, context) {
    this.key = Buffer.from(seedHex, 'hex');
    this.context = context;
    this.counter = 0;
    this.block = Buffer.alloc(0);
    this.pos = 0;
  }
  byte() {
    if (this.pos >= this.block.length) {
      this.block = crypto.createHmac('sha256', this.key).update(`${this.context}|${this.counter++}`, 'utf8').digest();
      this.pos = 0;
    }
    return this.block[this.pos++];
  }
  uint32() {
    return this.byte() * 16777216 + this.byte() * 65536 + this.byte() * 256 + this.byte();
  }
  /** Entier uniforme dans [0, n). */
  below(n) {
    const limit = Math.floor(4294967296 / n) * n;
    for (;;) {
      const x = this.uint32();
      if (x < limit) return x % n;
    }
  }
}

function shuffle(items, seedHex, context) {
  if (!/^[0-9a-f]{64}$/.test(seedHex)) throw new Error('Graine invalide');
  const a = items.slice();
  const stream = new ByteStream(seedHex, context);
  for (let i = a.length - 1; i > 0; i--) {
    const j = stream.below(i + 1);
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

/** Prépare une donne : graine secrète, engagement public, paquet mélangé. */
function prepareDeal(canonicalDeck, context) {
  const seed = newSeed();
  return { protocol: PROTOCOL, context, seed, commitment: commitment(seed, context), deck: shuffle(canonicalDeck, seed, context) };
}

/** Vérifie une donne révélée. Retourne { ok, reason, deck }. */
function verify({ seed, context, commitment: expected, deck }, canonicalDeck) {
  if (commitment(seed, context) !== expected) return { ok: false, reason: "L'engagement ne correspond pas à la graine" };
  const recomputed = shuffle(canonicalDeck, seed, context);
  if (deck && deck.join(',') !== recomputed.join(',')) return { ok: false, reason: "L'ordre des cartes ne correspond pas", deck: recomputed };
  return { ok: true, deck: recomputed };
}

module.exports = { PROTOCOL, newSeed, commitment, shuffle, prepareDeal, verify, ByteStream };
