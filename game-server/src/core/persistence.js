'use strict';
/**
 * Enregistrement en base des tables, parties, donnes, engagements de mélange, actions, résultats,
 * statistiques, chat et fair-play. Les écritures passent par une file : elles restent dans l'ordre
 * et une panne de base ne bloque jamais une partie en cours (l'erreur est journalisée).
 *
 * Sans configuration de base (DB_HOST vide), NullPersistence ne fait rien : pratique en développement.
 */
const crypto = require('crypto');

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const userIdOf = (u) => (u && !u.guest && /^\d+$/.test(String(u.id)) ? Number(u.id) : null);

class NullPersistence {
  roomCreated() {} inviteCreated() {} inviteRevoked() {} matchStarted() {} dealStarted() {} dealEnded() {}
  action() {} matchEnded() {} chat() {} fairplay() {} report() {} roomClosed() {}
  async flush() {}
}

class MysqlPersistence {
  constructor(dbConfig, logger = console) {
    const mysql = require('mysql2/promise');
    this.pool = mysql.createPool({ ...dbConfig, connectionLimit: 5, charset: 'utf8mb4', timezone: 'Z' });
    this.log = logger;
    this.queue = Promise.resolve();
    this.gameIds = new Map();
    // Au démarrage : les parties restées « en cours » (serveur arrêté) sont marquées interrompues.
    this.run('nettoyage', async () => {
      await this.pool.query("UPDATE game_matches SET status = 'aborted', ended_at = NOW() WHERE status = 'playing'");
      await this.pool.query('UPDATE game_rooms SET closed_at = NOW() WHERE closed_at IS NULL');
    });
  }

  run(label, fn) {
    this.queue = this.queue.then(fn).catch((e) => this.log.error(`[persistance] ${label} : ${e.message}`));
    return this.queue;
  }

  flush() { return this.queue; }

  async gameId(slug) {
    if (!this.gameIds.has(slug)) {
      const [rows] = await this.pool.query('SELECT id FROM games WHERE slug = ?', [slug]);
      if (!rows.length) throw new Error(`Jeu inconnu en base : ${slug}`);
      this.gameIds.set(slug, rows[0].id);
    }
    return this.gameIds.get(slug);
  }

  roomCreated(room) {
    const host = room.seats[0]?.user || { id: room.hostId };
    this.run('table', async () => {
      const s = room.settings;
      const [r] = await this.pool.query(
        'INSERT INTO game_rooms (code, game_id, host_user_id, name, mode, level, target, think_time, chat_mode) VALUES (?,?,?,?,?,?,?,?,?)',
        [room.id, await this.gameId(s.game), userIdOf(host) ?? (/^\d+$/.test(String(room.hostId)) ? Number(room.hostId) : null),
          s.name, s.mode, s.level, s.target, s.thinkTime, s.chat]);
      room.db = { roomId: r.insertId };
    });
  }

  roomClosed(room) {
    this.run('fermeture table', async () => {
      if (room.db) await this.pool.query('UPDATE game_rooms SET closed_at = NOW() WHERE id = ?', [room.db.roomId]);
    });
  }

  inviteCreated(room, token, userId, expiresAt) {
    this.run('invitation', async () => {
      await this.pool.query('INSERT INTO room_invites (room_id, token_hash, created_by, expires_at) VALUES (?,?,?,?)',
        [room.db.roomId, sha256(token), /^\d+$/.test(String(userId)) ? Number(userId) : null, new Date(expiresAt)]);
    });
  }

  inviteRevoked(room, token) {
    this.run('révocation', async () => {
      await this.pool.query('UPDATE room_invites SET revoked_at = NOW() WHERE token_hash = ?', [sha256(token)]);
    });
  }

  matchStarted(room) {
    const players = room.seats.map((s) => ({
      seat: s.index, kind: s.kind, user: s.user, name: s.kind === 'bot' ? s.name : s.user.name, botLevel: s.botLevel,
    }));
    const withBots = players.some((p) => p.kind === 'bot');
    const match = { matchNo: room.matchNo };
    room.dbMatch = match;
    this.run('partie', async () => {
      const gid = await this.gameId(room.settings.game);
      const [[rs]] = await this.pool.query('SELECT id FROM game_rulesets WHERE code = ?', [room.game.meta.rulesetVersion]);
      const [r] = await this.pool.query(
        'INSERT INTO game_matches (game_id, room_id, ruleset_id, game_mode, with_bots, settings) VALUES (?,?,?,?,?,?)',
        [gid, room.db?.roomId ?? null, rs ? rs.id : null, room.settings.mode, withBots ? 1 : 0, JSON.stringify(room.settings)]);
      match.id = r.insertId;
      for (const p of players) {
        await this.pool.query(
          'INSERT INTO game_match_players (match_id, seat, team, user_id, display_name, is_bot, bot_level, is_guest) VALUES (?,?,?,?,?,?,?,?)',
          [match.id, p.seat, p.seat % 2, p.kind === 'human' ? userIdOf(p.user) : null, p.name, p.kind === 'bot' ? 1 : 0,
            p.kind === 'bot' ? p.botLevel : null, p.kind === 'human' && p.user.guest ? 1 : 0]);
      }
    });
  }

  dealStarted(room, shuffle) {
    const match = room.dbMatch; const dealNo = room.state.dealNo;
    this.run('engagement', async () => {
      await this.pool.query('INSERT INTO shuffle_commitments (match_id, deal_no, protocol, context, commitment) VALUES (?,?,?,?,?)',
        [match.id, dealNo, shuffle.protocol, shuffle.context, shuffle.commitment]);
    });
  }

  dealEnded(room, shuffle, result) {
    const match = room.dbMatch; const dealNo = room.state.dealNo;
    this.run('révélation', async () => {
      await this.pool.query('UPDATE shuffle_commitments SET seed = ?, deck = ?, revealed_at = NOW() WHERE context = ?',
        [shuffle.seed, shuffle.deck.join(','), shuffle.context]);
      if (result) {
        await this.pool.query(
          'INSERT INTO game_rounds (match_id, deal_no, taker_seat, trump, points_team0, points_team1, result) VALUES (?,?,?,?,?,?,?)',
          [match.id, dealNo, result.taker, result.trump, result.add[0], result.add[1], JSON.stringify(result)]);
      }
    });
  }

  action(room, seq, seat, action, actor) {
    const match = room.dbMatch;
    this.run('action', async () => {
      await this.pool.query('INSERT INTO game_actions (match_id, seq, seat, actor, action) VALUES (?,?,?,?,?)',
        [match.id, seq, seat.index, actor, JSON.stringify(action)]);
    });
  }

  matchEnded(room, result) {
    const match = room.dbMatch;
    const mode = room.settings.mode === 'training' ? 'training' : 'human';
    const seats = room.seats.map((s) => ({ index: s.index, kind: s.kind, user: s.user, abandonedBy: s.abandonedBy, substitute: s.substitute }));
    const aborted = !!result.aborted || result.winnerTeam === null || result.winnerTeam === undefined;
    this.run('résultat', async () => {
      if (!match || !match.id) return;
      await this.pool.query('UPDATE game_matches SET status = ?, result = ?, ended_at = NOW() WHERE id = ?',
        [aborted ? 'aborted' : 'finished', JSON.stringify({ winnerTeam: result.winnerTeam ?? null, scores: result.scores }), match.id]);
      await this.pool.query(
        'INSERT INTO game_results (match_id, winner_team, score_team0, score_team1, deals, aborted) VALUES (?,?,?,?,?,?)',
        [match.id, aborted ? null : result.winnerTeam, result.scores[0], result.scores[1], result.deals || 0, aborted ? 1 : 0]);
      const gid = await this.gameId(room.settings.game);
      const capots = (team) => (result.history || []).filter((h) => (h.kind === 'capot' && h.taker % 2 === team) || (h.kind === 'capot_defense' && h.taker % 2 !== team)).length;
      for (const s of seats) {
        const team = s.index % 2;
        const abandoner = s.abandonedBy ? userIdOf(s.abandonedBy) : null;
        const player = s.kind === 'human' ? userIdOf(s.user) : null;
        if (abandoner) {
          await this.pool.query("UPDATE game_match_players SET outcome = 'abandon', substituted = 1 WHERE match_id = ? AND seat = ?", [match.id, s.index]);
          await this.bumpStats(abandoner, gid, mode, { abandoned: 1 });
          continue;
        }
        if (!player) continue;
        if (aborted) continue;
        const won = result.winnerTeam === team;
        await this.pool.query('UPDATE game_match_players SET outcome = ?, final_score = ? WHERE match_id = ? AND seat = ?',
          [won ? 'win' : 'loss', result.scores[team], match.id, s.index]);
        await this.bumpStats(player, gid, mode, { won: won ? 1 : 0, lost: won ? 0 : 1, capots: capots(team) });
        await this.pool.query("INSERT INTO fairplay_events (user_id, match_id, type) VALUES (?,?,'finished')", [player, match.id]);
      }
    });
  }

  async bumpStats(userId, gameId, mode, { won = 0, lost = 0, abandoned = 0, capots = 0 }) {
    const played = abandoned ? 0 : 1;
    const streak = won ? 1 : 0;
    await this.pool.query(
      `INSERT INTO user_game_stats (user_id, game_id, mode, played, won, lost, abandoned, current_streak, best_streak, capots)
       VALUES (?,?,?,?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE played = played + ?, won = won + ?, lost = lost + ?, abandoned = abandoned + ?, capots = capots + ?,
         best_streak = GREATEST(best_streak, IF(? = 1, current_streak + 1, 0)),
         current_streak = IF(? = 1, current_streak + 1, IF(? = 1 OR ? = 1, 0, current_streak))`,
      [userId, gameId, mode, played, won, lost, abandoned, streak, streak, capots,
        played, won, lost, abandoned, capots, won, won, lost, abandoned]);
  }

  chat(room, user, text, quick) {
    this.run('chat', async () => {
      if (!room.db) return;
      await this.pool.query('INSERT INTO game_chat (room_id, user_id, message, is_quick) VALUES (?,?,?,?)', [room.db.roomId, userIdOf(user), text, quick ? 1 : 0]);
    });
  }

  fairplay(room, user, type) {
    const uid = userIdOf(user); const match = room.dbMatch;
    if (!uid) return;
    this.run('fair-play', async () => {
      await this.pool.query('INSERT INTO fairplay_events (user_id, match_id, type) VALUES (?,?,?)', [uid, match?.id ?? null, type]);
    });
  }

  report(room, reporter, target, reason, comment) {
    this.run('signalement', async () => {
      await this.pool.query('INSERT INTO reports (reporter_id, target_user_id, room_id, reason, comment) VALUES (?,?,?,?,?)',
        [userIdOf(reporter), userIdOf(target), room.db?.roomId ?? null, reason, comment || null]);
    });
  }
}

function createPersistence(dbConfig, logger) {
  return dbConfig ? new MysqlPersistence(dbConfig, logger) : new NullPersistence();
}

module.exports = { createPersistence, NullPersistence, MysqlPersistence };
