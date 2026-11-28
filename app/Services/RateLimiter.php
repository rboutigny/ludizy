<?php
declare(strict_types=1);

namespace Ludizy\Services;

use Ludizy\Core\Database as DB;

/** Limitation des tentatives par identifiant et par adresse IP (fenêtre glissante). */
final class RateLimiter
{
    public static function tooMany(string $action, string $identifier, int $maxPerId, int $maxPerIp, int $minutes = 15): bool
    {
        $since = DB::now("-{$minutes} minutes");
        $byId = (int) DB::one('SELECT COUNT(*) AS n FROM login_attempts WHERE action = ? AND identifier = ? AND success = 0 AND created_at > ?', [$action, mb_strtolower($identifier), $since])['n'];
        $byIp = (int) DB::one('SELECT COUNT(*) AS n FROM login_attempts WHERE action = ? AND ip = ? AND success = 0 AND created_at > ?', [$action, client_ip(), $since])['n'];
        return $byId >= $maxPerId || $byIp >= $maxPerIp;
    }

    public static function hit(string $action, string $identifier, bool $success = false): void
    {
        DB::run('INSERT INTO login_attempts (action, identifier, ip, success) VALUES (?,?,?,?)', [$action, mb_strtolower(mb_substr($identifier, 0, 254)), client_ip(), $success ? 1 : 0]);
    }

    public static function clear(string $action, string $identifier): void
    {
        DB::run('DELETE FROM login_attempts WHERE action = ? AND identifier = ?', [$action, mb_strtolower($identifier)]);
    }
}
