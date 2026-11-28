<?php
declare(strict_types=1);

namespace Ludizy\Controllers;

use Ludizy\Core\Database as DB;
use Ludizy\Core\View;
use Ludizy\Models\User;
use Ludizy\Services\Auth;

/** Mon compte : profil, préférences d'accessibilité, mot de passe, export et suppression (§05). */
final class AccountController
{
    public const AVATARS = ['trefle' => '♣', 'coeur' => '♥', 'carreau' => '♦', 'pique' => '♠', 'soleil' => '☀', 'fleur' => '✿', 'etoile' => '★', 'lune' => '☾'];

    public function show(): void
    {
        $u = Auth::requireLogin();
        View::show('account/index', [
            'title' => 'Mon compte', 'noindex' => true, 'errors' => [],
            'stats' => User::stats((int) $u['id']), 'matches' => User::recentMatches((int) $u['id']),
        ]);
    }

    public function updateProfile(): void
    {
        $u = Auth::requireLogin();
        $avatar = array_key_exists($_POST['avatar'] ?? '', self::AVATARS) ? $_POST['avatar'] : 'trefle';
        $level = in_array($_POST['level'] ?? '', ['debutant', 'intermediaire', 'expert'], true) ? $_POST['level'] : 'debutant';
        DB::run('UPDATE user_profiles SET avatar = ?, level_declared = ?, show_presence = ?, show_stats = ? WHERE user_id = ?',
            [$avatar, $level, empty($_POST['show_presence']) ? 0 : 1, empty($_POST['show_stats']) ? 0 : 1, $u['id']]);
        DB::run('UPDATE user_settings SET comfort_mode = ?, reduce_motion = ?, notify_invites_email = ? WHERE user_id = ?',
            [empty($_POST['comfort_mode']) ? 0 : 1, empty($_POST['reduce_motion']) ? 0 : 1, empty($_POST['notify_invites_email']) ? 0 : 1, $u['id']]);
        DB::run('UPDATE users SET marketing_consent = ? WHERE id = ?', [empty($_POST['marketing']) ? 0 : 1, $u['id']]);
        flash('success', 'Vos préférences sont enregistrées.');
        redirect('/mon-compte/');
    }

    public function updatePassword(): void
    {
        $u = Auth::requireLogin();
        $full = DB::one('SELECT password_hash FROM users WHERE id = ?', [$u['id']]);
        $new = (string) ($_POST['password'] ?? '');
        $min = (int) config('security.password_min_length', 12);
        $error = null;
        if (!password_verify((string) ($_POST['current'] ?? ''), $full['password_hash'])) $error = 'Le mot de passe actuel est incorrect.';
        elseif (mb_strlen($new) < $min) $error = "Le nouveau mot de passe doit contenir au moins {$min} caractères.";
        elseif ($new !== ($_POST['password_confirm'] ?? '')) $error = 'Les deux mots de passe ne sont pas identiques.';
        if ($error) { flash('error', $error); redirect('/mon-compte/#mot-de-passe'); }
        DB::run('UPDATE users SET password_hash = ? WHERE id = ?', [Auth::hashPassword($new), $u['id']]);
        DB::run('DELETE FROM user_sessions WHERE user_id = ?', [$u['id']]);
        flash('success', 'Votre mot de passe a été changé.');
        redirect('/mon-compte/');
    }

    public function export(): void
    {
        $u = Auth::requireLogin();
        header('Content-Type: application/json; charset=utf-8');
        header('Content-Disposition: attachment; filename="ludizy-mes-donnees.json"');
        echo json_encode(User::export((int) $u['id']), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        exit;
    }

    public function delete(): void
    {
        $u = Auth::requireLogin();
        $full = DB::one('SELECT password_hash FROM users WHERE id = ?', [$u['id']]);
        if (!password_verify((string) ($_POST['password'] ?? ''), $full['password_hash']) || ($_POST['confirm'] ?? '') !== 'SUPPRIMER') {
            flash('error', 'Suppression annulée : mot de passe incorrect ou mot « SUPPRIMER » non saisi.');
            redirect('/mon-compte/#suppression');
        }
        User::anonymize((int) $u['id']);
        Auth::logout();
        flash('info', 'Votre compte a été supprimé. Merci d\'avoir joué sur Ludizy.');
        redirect('/');
    }

    /** Profil public d'un joueur (jamais l'e-mail ni la date de naissance). */
    public function publicProfile(string $username): void
    {
        $p = User::findPublic($username);
        if (!$p) View::show('errors/message', ['title' => 'Joueur introuvable', 'message' => 'Ce joueur n\'existe pas.', 'noindex' => true], 404);
        View::show('account/public', ['title' => $p['username'], 'noindex' => true, 'player' => $p, 'stats' => $p['show_stats'] ? User::stats((int) $p['id']) : []]);
    }
}
