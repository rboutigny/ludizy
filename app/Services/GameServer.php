<?php
declare(strict_types=1);

namespace Ludizy\Services;

/** Compteurs réels lus sur le serveur de jeu (jamais de faux chiffres, §04). */
final class GameServer
{
    public static function stats(): ?array
    {
        $url = rtrim((string) config('game_server.internal_url'), '/') . '/stats';
        $ctx = stream_context_create(['http' => ['timeout' => 0.6, 'ignore_errors' => true]]);
        $json = @file_get_contents($url, false, $ctx);
        if ($json === false) return null;
        $data = json_decode($json, true);
        return is_array($data) ? $data : null;
    }
}
