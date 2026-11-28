'use strict';
/**
 * Jetons de jeu courts émis par le site PHP (app/Services/GameTokenService.php).
 * Format : base64url(JSON) + "." + base64url(HMAC-SHA256(secret, base64url(JSON)))
 * Contenu : { sub, name, guest, lvl, iat, exp }
 */
const crypto = require('crypto');

const b64url = (buf) => Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function sign(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  const mac = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  return `${body}.${mac}`;
}

function verify(token, secret, now = Date.now()) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const expected = b64url(crypto.createHmac('sha256', secret).update(parts[0]).digest());
  const a = Buffer.from(parts[1]); const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  let p;
  try { p = JSON.parse(Buffer.from(parts[0].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8')); } catch { return null; }
  if (!p || typeof p.exp !== 'number' || p.exp * 1000 < now) return null;
  if (typeof p.sub !== 'string' || typeof p.name !== 'string') return null;
  return { id: p.sub, name: p.name.slice(0, 20), guest: !!p.guest, level: p.lvl || 'debutant' };
}

module.exports = { sign, verify };
