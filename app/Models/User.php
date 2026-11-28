<?php
declare(strict_types=1);

namespace Ludizy\Models;

use Ludizy\Core\Database as DB;

/** Accès aux comptes membres et à leurs profils/préférences. */
final class User
{
    public static function find(int $id): ?array
    {
        return DB::one('SELECT u.*, p.avatar, p.level_declared, p.show_presence, p.show_stats, s.comfort_mode, s.reduce_motion, s.notify_invites_email
            FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id LEFT JOIN user_settings s ON s.user_id = u.id WHERE u.id = ?', [$id]);
    }

    public static function findByLogin(string $login): ?array
    {
        return DB::one('SELECT * FROM users WHERE (email = ? OR username = ?) AND status <> "deleted" LIMIT 1', [mb_strtolower($login), $login]);
    }

    public static function findByEmail(string $email): ?array
    {
        return DB::one('SELECT * FROM users WHERE email = ? AND status <> "deleted"', [mb_strtolower($email)]);
    }

    public static function findPublic(string $username): ?array
    {
        return DB::one('SELECT u.id, u.username, u.created_at, p.avatar, p.level_declared, p.show_stats
            FROM users u JOIN user_profiles p ON p.user_id = u.id WHERE u.username = ? AND u.status = "active"', [$username]);
    }

    public static function usernameTaken(string $username): bool
    {
        return DB::one('SELECT id FROM users WHERE username = ?', [$username]) !== null;
    }

    public static function emailTaken(string $email): bool
    {
        return DB::one('SELECT id FROM users WHERE email = ?', [mb_strtolower($email)]) !== null;
    }

    public static function create(array $d): int
    {
        return (int) DB::transaction(static function () use ($d) {
            DB::run('INSERT INTO users (username, email, password_hash, birthdate, status, cgu_accepted_at, marketing_consent) VALUES (?,?,?,?, "pending", ?, ?)',
                [$d['username'], mb_strtolower($d['email']), $d['password_hash'], $d['birthdate'], DB::now(), $d['marketing'] ? 1 : 0]);
            $id = (int) DB::pdo()->lastInsertId();
            DB::run('INSERT INTO user_profiles (user_id, level_declared) VALUES (?, ?)', [$id, $d['level']]);
            DB::run('INSERT INTO user_settings (user_id, comfort_mode) VALUES (?, ?)', [$id, $d['comfort'] ? 1 : 0]);
            return $id;
        });
    }

    public static function stats(int $userId): array
    {
        return DB::all('SELECT g.name, g.slug, s.* FROM user_game_stats s JOIN games g ON g.id = s.game_id WHERE s.user_id = ? ORDER BY g.sort_order, s.mode', [$userId]);
    }

    public static function recentMatches(int $userId, int $limit = 10): array
    {
        return DB::all('SELECT m.id, m.game_mode, m.with_bots, m.started_at, m.ended_at, m.status, mp.outcome, mp.final_score, r.score_team0, r.score_team1, mp.team
            FROM game_match_players mp JOIN game_matches m ON m.id = mp.match_id LEFT JOIN game_results r ON r.match_id = m.id
            WHERE mp.user_id = ? AND m.status <> "playing" ORDER BY m.id DESC LIMIT ' . max(1, min(50, $limit)), [$userId]);
    }

    /** Suppression du compte : anonymisation (les parties passées restent cohérentes pour les autres joueurs). */
    public static function anonymize(int $id): void
    {
        DB::transaction(static function () use ($id) {
            DB::run('UPDATE users SET username = ?, email = ?, password_hash = ?, birthdate = NULL, status = "deleted", marketing_consent = 0, deleted_at = ? WHERE id = ?',
                ['supprime' . $id, 'supprime-' . $id . '@invalid.ludizy', password_hash(bin2hex(random_bytes(16)), PASSWORD_DEFAULT), DB::now(), $id]);
            DB::run('UPDATE user_profiles SET bio = NULL, avatar = "trefle" WHERE user_id = ?', [$id]);
            DB::run('UPDATE game_match_players SET display_name = "Ancien joueur" WHERE user_id = ?', [$id]);
            foreach (['user_sessions', 'email_verifications', 'password_resets', 'user_friends', 'user_blocks', 'notifications'] as $t) {
                DB::run("DELETE FROM {$t} WHERE user_id = ?", [$id]);
            }
            DB::run('DELETE FROM user_friends WHERE friend_id = ?', [$id]);
        });
    }

    /** Export des données personnelles (RGPD). */
    public static function export(int $id): array
    {
        $user = DB::one('SELECT id, username, email, birthdate, status, created_at, last_login_at, marketing_consent, email_verified_at FROM users WHERE id = ?', [$id]);
        return [
            'compte' => $user,
            'profil' => DB::one('SELECT avatar, bio, level_declared, show_presence, show_stats FROM user_profiles WHERE user_id = ?', [$id]),
            'preferences' => DB::one('SELECT comfort_mode, reduce_motion, notify_invites_email FROM user_settings WHERE user_id = ?', [$id]),
            'statistiques' => DB::all('SELECT g.slug AS jeu, s.mode, s.played, s.won, s.lost, s.abandoned, s.best_streak, s.capots FROM user_game_stats s JOIN games g ON g.id = s.game_id WHERE s.user_id = ?', [$id]),
            'parties' => self::recentMatches($id, 50),
            'messages_chat' => DB::all('SELECT message, created_at FROM game_chat WHERE user_id = ? ORDER BY id DESC LIMIT 500', [$id]),
            'genere_le' => date('c'),
        ];
    }
}
