<?php
declare(strict_types=1);

namespace Ludizy\Controllers;

use Ludizy\Core\Database as DB;
use Ludizy\Services\Auth;
use Ludizy\Services\GameToken;

/** Petites routes JSON utilisées par les pages de jeu. Protégées par l'en-tête X-CSRF-Token. */
final class ApiController
{
    private function json(array $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        echo json_encode($data, JSON_UNESCAPED_UNICODE);
        exit;
    }

    /** Jeton court pour se connecter au serveur de jeu (membre, ou invité pour l'entraînement). */
    public function gameToken(): void
    {
        $issued = GameToken::issue(Auth::user());
        $this->json($issued + ['server' => (string) config('game_server.public_url')]);
    }

    public function preferences(): void
    {
        $u = Auth::user();
        $comfort = !empty($_POST['comfort']) ? 1 : 0;
        if ($u) DB::run('UPDATE user_settings SET comfort_mode = ? WHERE user_id = ?', [$comfort, $u['id']]);
        $this->json(['ok' => true, 'saved' => (bool) $u]);
    }
}
