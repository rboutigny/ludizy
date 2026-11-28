/**
 * Ludizy : vérification d'une donne (protocole ludizy-shuffle-v1), directement dans le navigateur.
 * Même algorithme que game-server/src/core/fairShuffle.js :
 *   engagement = SHA-256("ludizy-shuffle-v1|" + contexte + "|" + graine)
 *   mélange    = Fisher-Yates, tirages HMAC-SHA256(graine, contexte + "|" + compteur), rejet pour éviter le biais.
 */
(function () {
  'use strict';
  var PROTOCOL = 'ludizy-shuffle-v1';
  var SUITS = ['S', 'H', 'C', 'D'];
  var RANKS = ['7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  var enc = new TextEncoder();

  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
  }
  function fromHex(h) {
    var out = new Uint8Array(h.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(h.substr(i * 2, 2), 16);
    return out;
  }
  function canonicalDeck() {
    var d = [];
    SUITS.forEach(function (s) { RANKS.forEach(function (r) { d.push(r + s); }); });
    return d;
  }
  async function commitment(seedHex, context) {
    return hex(await crypto.subtle.digest('SHA-256', enc.encode(PROTOCOL + '|' + context + '|' + seedHex)));
  }
  async function shuffle(items, seedHex, context) {
    if (!/^[0-9a-f]{64}$/.test(seedHex)) throw new Error('Graine invalide (64 caractères hexadécimaux attendus)');
    var key = await crypto.subtle.importKey('raw', fromHex(seedHex), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    var counter = 0, block = new Uint8Array(0), pos = 0;
    async function byte() {
      if (pos >= block.length) {
        block = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(context + '|' + (counter++))));
        pos = 0;
      }
      return block[pos++];
    }
    async function uint32() { return (await byte()) * 16777216 + (await byte()) * 65536 + (await byte()) * 256 + (await byte()); }
    async function below(n) {
      var limit = Math.floor(4294967296 / n) * n;
      for (;;) { var x = await uint32(); if (x < limit) return x % n; }
    }
    var a = items.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = await below(i + 1);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  async function verify(seed, context, expected) {
    var c = await commitment(seed, context);
    if (c !== expected) return { ok: false, reason: "L'empreinte publiée ne correspond pas à cette graine.", computed: c };
    return { ok: true, deck: await shuffle(canonicalDeck(), seed, context) };
  }

  window.LudizyFair = { PROTOCOL: PROTOCOL, canonicalDeck: canonicalDeck, commitment: commitment, shuffle: shuffle, verify: verify };

  /* ---------- Page « Jeu équitable » ---------- */
  if (typeof document === 'undefined') return;
  var SYM = { S: '♠', H: '♥', D: '♦', C: '♣' };
  var LABEL = { J: 'V', Q: 'D', K: 'R' };
  function cardHtml(c) {
    var s = c.slice(-1), r = c.slice(0, -1), red = s === 'H' || s === 'D';
    return '<span class="mini-card' + (red ? ' red' : '') + '">' + (LABEL[r] || r) + SYM[s] + '</span>';
  }
  document.addEventListener('DOMContentLoaded', function () {
    var form = document.getElementById('verifForm');
    if (!form) return;
    var params = new URLSearchParams(location.search);
    ['graine', 'contexte', 'empreinte'].forEach(function (k) { if (params.get(k)) form.elements[k].value = params.get(k); });
    var out = document.getElementById('verifResult');
    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      out.className = 'verif-result';
      out.textContent = 'Calcul en cours…';
      try {
        var r = await verify(form.elements.graine.value.trim().toLowerCase(), form.elements.contexte.value.trim(), form.elements.empreinte.value.trim().toLowerCase());
        if (!r.ok) { out.className = 'verif-result ko'; out.textContent = '✗ ' + r.reason; return; }
        var d = r.deck;
        var html = '<p><strong>✓ Donne vérifiée.</strong> La graine correspond à l\'empreinte publiée avant la donne : les cartes n\'ont pas été modifiées ensuite.</p>';
        html += '<p>Ordre du paquet après mélange (distribution 3 puis 2 cartes en commençant à droite du donneur, carte retournée en 21e position) :</p><div class="deck-line">' + d.map(cardHtml).join('') + '</div>';
        out.className = 'verif-result ok';
        out.innerHTML = html;
      } catch (err) {
        out.className = 'verif-result ko';
        out.textContent = '✗ ' + err.message;
      }
    });
    if (params.get('graine')) form.requestSubmit();
  });
})();
