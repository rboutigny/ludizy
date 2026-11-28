'use strict';
/** Configuration par variables d'environnement (fichier .env chargé par le service systemd ou pm2). */
const env = process.env;

const config = {
  port: Number(env.PORT || 3001),
  host: env.HOST || '127.0.0.1',
  secret: env.GAME_TOKEN_SECRET || '',
  allowedOrigins: (env.ALLOWED_ORIGINS || 'http://localhost:8000').split(',').map((s) => s.trim()).filter(Boolean),
  db: env.DB_HOST ? {
    host: env.DB_HOST, port: Number(env.DB_PORT || 3306), user: env.DB_USER, password: env.DB_PASSWORD, database: env.DB_NAME,
  } : null,
  delays: {
    bot: Number(env.BOT_DELAY_MS || 900),
    trick: Number(env.TRICK_PAUSE_MS || 1400),
    nextDeal: Number(env.NEXT_DEAL_MS || 12000),
    redeal: Number(env.REDEAL_MS || 2200),
  },
  reconnectGraceMs: Number(env.RECONNECT_GRACE_MS || 20000),
  waitingSeatGraceMs: Number(env.WAITING_SEAT_GRACE_MS || 60000),
  inviteTtlMs: Number(env.INVITE_TTL_HOURS || 24) * 3600 * 1000,
};

module.exports = config;
