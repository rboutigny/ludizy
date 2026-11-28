<?php
declare(strict_types=1);

namespace Ludizy\Admin\Controllers;

use Ludizy\Core\Database as DB;
use Ludizy\Core\View;
use Ludizy\Services\Auth;
use Ludizy\Services\GameServer;

/** Back-office (§11) : premier tableau de bord. Accès réservé au rôle « admin ». */
final class DashboardController
{
    public function index(): void
    {
        Auth::requireLogin();
        if (!Auth::isAdmin()) View::show('errors/message', ['title' => 'Accès refusé', 'message' => 'Cette page est réservée à l\'administration.', 'noindex' => true], 403);
        $count = static fn (string $sql, array $p = []) => (int) (DB::one($sql, $p)['n'] ?? 0);
        View::show('admin:dashboard', [
            'title' => 'Administration', 'noindex' => true,
            'live' => GameServer::stats(),
            'kpi' => [
                'Membres actifs' => $count('SELECT COUNT(*) n FROM users WHERE status = "active"'),
                'En attente de confirmation' => $count('SELECT COUNT(*) n FROM users WHERE status = "pending"'),
                'Inscriptions (7 jours)' => $count('SELECT COUNT(*) n FROM users WHERE created_at > ?', [DB::now('-7 days')]),
                'Parties terminées (24 h)' => $count('SELECT COUNT(*) n FROM game_matches WHERE status = "finished" AND ended_at > ?', [DB::now('-1 day')]),
                'Abandons (7 jours)' => $count('SELECT COUNT(*) n FROM fairplay_events WHERE type = "abandon" AND created_at > ?', [DB::now('-7 days')]),
                'Signalements ouverts' => $count('SELECT COUNT(*) n FROM reports WHERE status = "open"'),
            ],
            'reports' => DB::all('SELECT r.*, a.username AS reporter, t.username AS target FROM reports r LEFT JOIN users a ON a.id = r.reporter_id LEFT JOIN users t ON t.id = r.target_user_id WHERE r.status = "open" ORDER BY r.id DESC LIMIT 20'),
            'latest' => DB::all('SELECT id, username, status, created_at FROM users ORDER BY id DESC LIMIT 10'),
        ]);
    }
}
