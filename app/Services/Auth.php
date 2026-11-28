<?php
declare(strict_types=1);

namespace Ludizy\Services;

use Ludizy\Core\Database as DB;
use Ludizy\Core\Session;
use Ludizy\Models\User;

/** Connexion, déconnexion, « rester connecté », jetons d'e-mail et de mot de passe. */
final class Auth
{
    private const REMEMBER_COOKIE = 'ludizy_rm';
    private static ?array $user = null;
    private static bool $loaded = false;

    public static function user(): ?array
    {
        if (!self::$loaded) {
            self::$loaded = true;
            $id = $_SESSION['uid'] ?? null;
            if ($id) {
                $u = User::find((int) $id);
                self::$user = ($u && $u['status'] === 'active') ? $u : null;
                if (!self::$user) unset($_SESSION['uid']);
            } elseif (!empty($_COOKIE[self::REMEMBER_COOKIE])) {
                self::loginFromRememberCookie((string) $_COOKIE[self::REMEMBER_COOKIE]);
            }
        }
        return self::$user;
    }

    public static function check(): bool { return self::user() !== null; }

    public static function isAdmin(): bool { return (self::user()['role'] ?? '') === 'admin'; }

    public static function hashPassword(string $password): string
    {
        return defined('PASSWORD_ARGON2ID') ? password_hash($password, PASSWORD_ARGON2ID) : password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    }

    public static function login(array $user, bool $remember): void
    {
        Session::regenerate();
        $_SESSION['uid'] = (int) $user['id'];
        DB::run('UPDATE users SET last_login_at = ? WHERE id = ?', [DB::now(), $user['id']]);
        if ($remember) self::issueRememberCookie((int) $user['id']);
        self::$loaded = false;
    }

    public static function logout(): void
    {
        if (!empty($_COOKIE[self::REMEMBER_COOKIE])) {
            [$selector] = explode(':', (string) $_COOKIE[self::REMEMBER_COOKIE]) + [''];
            DB::run('DELETE FROM user_sessions WHERE selector = ?', [$selector]);
            self::setCookie('', time() - 3600);
        }
        $_SESSION = [];
        Session::regenerate();
        self::$user = null;
    }

    private static function issueRememberCookie(int $userId): void
    {
        $selector = bin2hex(random_bytes(12));
        $validator = bin2hex(random_bytes(32));
        $days = (int) config('security.remember_days', 30);
        DB::run('INSERT INTO user_sessions (user_id, selector, validator_hash, user_agent, ip, expires_at) VALUES (?,?,?,?,?,?)',
            [$userId, $selector, hash('sha256', $validator), mb_substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255), client_ip(), DB::now("+{$days} days")]);
        self::setCookie($selector . ':' . $validator, time() + $days * 86400);
    }

    private static function loginFromRememberCookie(string $cookie): void
    {
        [$selector, $validator] = explode(':', $cookie) + ['', ''];
        $row = DB::one('SELECT * FROM user_sessions WHERE selector = ? AND expires_at > ?', [$selector, DB::now()]);
        if (!$row || !hash_equals($row['validator_hash'], hash('sha256', $validator))) { self::setCookie('', time() - 3600); return; }
        $u = User::find((int) $row['user_id']);
        if (!$u || $u['status'] !== 'active') return;
        // Rotation du jeton à chaque utilisation.
        DB::run('DELETE FROM user_sessions WHERE id = ?', [$row['id']]);
        Session::regenerate();
        $_SESSION['uid'] = (int) $u['id'];
        self::issueRememberCookie((int) $u['id']);
        self::$user = $u;
    }

    private static function setCookie(string $value, int $expires): void
    {
        if (headers_sent()) return;
        setcookie(self::REMEMBER_COOKIE, $value, ['expires' => $expires, 'path' => '/', 'secure' => str_starts_with((string) config('app_url'), 'https://'), 'httponly' => true, 'samesite' => 'Lax']);
    }

    /* ---------- Jetons envoyés par e-mail : seul leur hachage est stocké ---------- */

    public static function createEmailToken(int $userId, string $email): string
    {
        $token = bin2hex(random_bytes(32));
        $hours = (int) config('security.email_token_hours', 48);
        DB::run('UPDATE email_verifications SET used_at = ? WHERE user_id = ? AND used_at IS NULL', [DB::now(), $userId]);
        DB::run('INSERT INTO email_verifications (user_id, email, token_hash, expires_at) VALUES (?,?,?,?)', [$userId, $email, hash('sha256', $token), DB::now("+{$hours} hours")]);
        return $token;
    }

    public static function consumeEmailToken(string $token): ?array
    {
        $row = DB::one('SELECT * FROM email_verifications WHERE token_hash = ?', [hash('sha256', $token)]);
        if (!$row || $row['used_at'] !== null || $row['expires_at'] < DB::now()) return null;
        DB::run('UPDATE email_verifications SET used_at = ? WHERE id = ?', [DB::now(), $row['id']]);
        return $row;
    }

    public static function createResetToken(int $userId): string
    {
        $token = bin2hex(random_bytes(32));
        $minutes = (int) config('security.reset_token_minutes', 60);
        DB::run('UPDATE password_resets SET used_at = ? WHERE user_id = ? AND used_at IS NULL', [DB::now(), $userId]);
        DB::run('INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?,?,?)', [$userId, hash('sha256', $token), DB::now("+{$minutes} minutes")]);
        return $token;
    }

    public static function findResetToken(string $token): ?array
    {
        $row = DB::one('SELECT * FROM password_resets WHERE token_hash = ?', [hash('sha256', $token)]);
        return ($row && $row['used_at'] === null && $row['expires_at'] >= DB::now()) ? $row : null;
    }

    public static function requireLogin(): array
    {
        $u = self::user();
        if (!$u) {
            flash('info', 'Connectez-vous pour accéder à cette page.');
            redirect('/connexion/?retour=' . rawurlencode((string) ($_SERVER['REQUEST_URI'] ?? '/')));
        }
        return $u;
    }
}
