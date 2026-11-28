<?php
declare(strict_types=1);

namespace Ludizy\Services;

/**
 * Jetons de jeu courts, vérifiés par le serveur Node.js (game-server/src/core/auth.js).
 * Format : base64url(JSON) . "." . base64url(HMAC-SHA256(secret, base64url(JSON)))
 */
final class GameToken
{
    public static function b64url(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    public static function issue(?array $user): array
    {
        if ($user) {
            $payload = ['sub' => (string) $user['id'], 'name' => $user['username'], 'guest' => false, 'lvl' => $user['level_declared'] ?? 'debutant'];
        } else {
            if (empty($_SESSION['guest_id'])) {
                $_SESSION['guest_id'] = 'g_' . bin2hex(random_bytes(8));
                $_SESSION['guest_name'] = 'Invité ' . random_int(100, 999);
            }
            $payload = ['sub' => $_SESSION['guest_id'], 'name' => $_SESSION['guest_name'], 'guest' => true, 'lvl' => 'debutant'];
        }
        $now = time();
        $payload += ['iat' => $now, 'exp' => $now + (int) config('game_server.token_ttl', 300)];
        return ['token' => self::sign($payload, (string) config('game_server.token_secret')), 'user' => ['id' => $payload['sub'], 'name' => $payload['name'], 'guest' => $payload['guest']]];
    }

    public static function sign(array $payload, string $secret): string
    {
        if (strlen($secret) < 32) throw new \RuntimeException('game_server.token_secret manquant ou trop court');
        $body = self::b64url(json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
        return $body . '.' . self::b64url(hash_hmac('sha256', $body, $secret, true));
    }
}
