<?php
declare(strict_types=1);

namespace Ludizy\Models;

use Ludizy\Core\Database as DB;

final class Game
{
    public static function catalogue(): array
    {
        return DB::all('SELECT * FROM games WHERE status <> "hidden" ORDER BY sort_order');
    }

    /** Classement des parties entre humains (hors entraînement). */
    public static function ranking(string $slug, int $limit = 50): array
    {
        return DB::all('SELECT u.username, p.avatar, s.played, s.won, s.best_streak, ROUND(100 * s.won / NULLIF(s.played, 0)) AS rate
            FROM user_game_stats s JOIN games g ON g.id = s.game_id JOIN users u ON u.id = s.user_id JOIN user_profiles p ON p.user_id = u.id
            WHERE g.slug = ? AND s.mode = "human" AND u.status = "active" AND p.show_stats = 1 AND s.played > 0
            ORDER BY s.won DESC, rate DESC, s.played ASC LIMIT ' . max(1, min(100, $limit)), [$slug]);
    }

    public static function members(): int
    {
        return (int) (DB::one('SELECT COUNT(*) AS n FROM users WHERE status = "active"')['n'] ?? 0);
    }
}
