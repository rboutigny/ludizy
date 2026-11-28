<?php
declare(strict_types=1);

namespace Ludizy\Controllers;

use Ludizy\Core\Database as DB;
use Ludizy\Core\View;
use Ludizy\Models\User;
use Ludizy\Services\Auth;
use Ludizy\Services\Mailer;
use Ludizy\Services\RateLimiter;

/** Inscription, confirmation e-mail, connexion, mot de passe oublié (§05). */
final class AuthController
{
    /* ---------- Inscription ---------- */

    public function registerForm(): void
    {
        if (Auth::check()) redirect('/jeux/belote/');
        View::show('auth/register', ['title' => 'Inscription gratuite', 'noindex' => false, 'errors' => []]);
    }

    public function register(): void
    {
        $in = [
            'username' => trim((string) ($_POST['username'] ?? '')),
            'email' => mb_strtolower(trim((string) ($_POST['email'] ?? ''))),
            'password' => (string) ($_POST['password'] ?? ''),
            'password_confirm' => (string) ($_POST['password_confirm'] ?? ''),
            'birthdate' => trim((string) ($_POST['birthdate'] ?? '')),
            'level' => (string) ($_POST['level'] ?? 'debutant'),
            'cgu' => !empty($_POST['cgu']),
            'marketing' => !empty($_POST['marketing']),
            'comfort' => !empty($_POST['comfort']),
        ];
        $_SESSION['_old'] = array_intersect_key($in, array_flip(['username', 'email', 'birthdate', 'level']));
        $errors = [];

        if (!preg_match('/^[\p{L}\p{N}_.-]{3,20}$/u', $in['username'])) {
            $errors['username'] = 'Le pseudo doit contenir de 3 à 20 caractères : lettres, chiffres, tiret, point ou tiret bas.';
        } elseif (preg_match('/^(supprime|admin|ludizy|moderat|robot|invit)/iu', $in['username'])) {
            $errors['username'] = 'Ce pseudo est réservé. Choisissez-en un autre.';
        }
        if (!filter_var($in['email'], FILTER_VALIDATE_EMAIL) || mb_strlen($in['email']) > 254) {
            $errors['email'] = 'Cette adresse e-mail ne semble pas valide.';
        }
        $min = (int) config('security.password_min_length', 12);
        if (mb_strlen($in['password']) < $min) {
            $errors['password'] = "Le mot de passe doit contenir au moins {$min} caractères. Astuce : une petite phrase facile à retenir.";
        } elseif ($in['password'] !== $in['password_confirm']) {
            $errors['password_confirm'] = 'Les deux mots de passe ne sont pas identiques.';
        }
        $birth = \DateTimeImmutable::createFromFormat('!Y-m-d', $in['birthdate']);
        $minAge = (int) config('security.min_age', 18);
        if (!$birth || $birth->format('Y-m-d') !== $in['birthdate'] || $birth < new \DateTimeImmutable('1900-01-01')) {
            $errors['birthdate'] = 'Indiquez votre date de naissance.';
        } elseif ($birth > new \DateTimeImmutable("-{$minAge} years")) {
            $errors['birthdate'] = "Ludizy est réservé aux personnes de {$minAge} ans et plus.";
        }
        if (!in_array($in['level'], ['debutant', 'intermediaire', 'expert'], true)) $in['level'] = 'debutant';
        if (!$in['cgu']) $errors['cgu'] = "Merci d'accepter les conditions d'utilisation pour créer votre compte.";

        if (RateLimiter::tooMany('register', client_ip(), 5, 5, 60)) {
            $errors['form'] = 'Trop d\'inscriptions depuis votre connexion. Réessayez dans une heure.';
        }
        if (!$errors && User::usernameTaken($in['username'])) $errors['username'] = 'Ce pseudo est déjà pris. Essayez une variante.';
        if (!$errors && User::emailTaken($in['email'])) {
            $errors['email'] = 'Un compte existe déjà avec cette adresse. <a href="/connexion/">Se connecter</a> ou <a href="/mot-de-passe-oublie/">retrouver son mot de passe</a>.';
        }
        if ($errors) {
            RateLimiter::hit('register', client_ip());
            View::show('auth/register', ['title' => 'Inscription gratuite', 'errors' => $errors], 422);
        }

        $id = User::create([
            'username' => $in['username'], 'email' => $in['email'], 'password_hash' => Auth::hashPassword($in['password']),
            'birthdate' => $in['birthdate'], 'level' => $in['level'], 'marketing' => $in['marketing'], 'comfort' => $in['comfort'],
        ]);
        RateLimiter::hit('register', client_ip(), true);
        $this->sendConfirmation($id, $in['username'], $in['email']);
        unset($_SESSION['_old']);
        $_SESSION['pending_email'] = $in['email'];
        redirect('/inscription/verifiez-vos-emails/');
    }

    public function checkEmail(): void
    {
        View::show('auth/check-email', ['title' => 'Vérifiez vos e-mails', 'email' => $_SESSION['pending_email'] ?? null, 'noindex' => true]);
    }

    private function sendConfirmation(int $userId, string $username, string $email): void
    {
        $token = Auth::createEmailToken($userId, $email);
        Mailer::send($email, 'confirmation', [
            'username' => $username,
            'link' => url('/confirmation/?jeton=' . $token),
            'hours' => (int) config('security.email_token_hours', 48),
        ]);
    }

    /** Lien reçu par e-mail : active le compte et connecte le joueur. */
    public function confirm(): void
    {
        $row = Auth::consumeEmailToken((string) ($_GET['jeton'] ?? ''));
        if (!$row) {
            View::show('errors/message', ['title' => 'Lien expiré ou déjà utilisé', 'noindex' => true,
                'message' => 'Ce lien de confirmation n\'est plus valable. Demandez un nouveau lien ci-dessous.',
                'action' => ['/inscription/renvoyer/', 'Recevoir un nouveau lien']], 410);
        }
        $user = User::find((int) $row['user_id']);
        if (!$user || $user['email'] !== $row['email'] || !in_array($user['status'], ['pending', 'active'], true)) {
            View::show('errors/message', ['title' => 'Compte indisponible', 'message' => 'Ce compte ne peut pas être activé. Contactez-nous si besoin.'], 410);
        }
        $first = $user['email_verified_at'] === null;
        DB::run('UPDATE users SET status = "active", email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?', [DB::now(), $user['id']]);
        if ($first) Mailer::send($user['email'], 'bienvenue', ['username' => $user['username']]);
        Auth::login($user, false);
        unset($_SESSION['pending_email']);
        flash('success', 'Bienvenue ' . $user['username'] . ' ! Votre compte est activé. Choisissez votre partie.');
        redirect('/jeux/belote/');
    }

    public function resendForm(): void
    {
        View::show('auth/resend', ['title' => 'Recevoir un nouveau lien', 'noindex' => true, 'sent' => false]);
    }

    public function resend(): void
    {
        $email = mb_strtolower(trim((string) ($_POST['email'] ?? '')));
        if (!RateLimiter::tooMany('resend', $email, 3, 10, 60)) {
            RateLimiter::hit('resend', $email);
            $user = User::findByEmail($email);
            if ($user && $user['status'] === 'pending') $this->sendConfirmation((int) $user['id'], $user['username'], $user['email']);
        }
        // Même réponse dans tous les cas : on ne révèle pas quelles adresses sont inscrites.
        View::show('auth/resend', ['title' => 'Recevoir un nouveau lien', 'noindex' => true, 'sent' => true]);
    }

    /* ---------- Connexion ---------- */

    public function loginForm(): void
    {
        if (Auth::check()) redirect('/jeux/belote/');
        View::show('auth/login', ['title' => 'Connexion', 'errors' => [], 'retour' => $this->safeReturn($_GET['retour'] ?? '')]);
    }

    public function login(): void
    {
        $login = trim((string) ($_POST['login'] ?? ''));
        $password = (string) ($_POST['password'] ?? '');
        $retour = $this->safeReturn($_POST['retour'] ?? '');
        $_SESSION['_old'] = ['login' => $login];
        $fail = static fn (string $msg, int $code = 422) => View::show('auth/login', ['title' => 'Connexion', 'errors' => ['form' => $msg], 'retour' => $retour], $code);

        if (RateLimiter::tooMany('login', $login, (int) config('security.login_max_attempts', 5), (int) config('security.login_max_attempts_ip', 30))) {
            $fail('Trop de tentatives. Patientez 15 minutes ou choisissez « Mot de passe oublié ».', 429);
        }
        $user = $login !== '' ? User::findByLogin($login) : null;
        if (!$user || !password_verify($password, $user['password_hash'])) {
            RateLimiter::hit('login', $login);
            $fail('Pseudo, e-mail ou mot de passe incorrect.');
        }
        if ($user['status'] === 'pending') {
            $_SESSION['pending_email'] = $user['email'];
            $fail('Votre adresse e-mail n\'est pas encore confirmée. Cliquez sur le lien reçu par e-mail ou <a href="/inscription/renvoyer/">demandez un nouveau lien</a>.');
        }
        if ($user['status'] !== 'active') $fail('Ce compte est suspendu. Contactez-nous pour en savoir plus.', 403);

        if (password_needs_rehash($user['password_hash'], defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_BCRYPT)) {
            DB::run('UPDATE users SET password_hash = ? WHERE id = ?', [Auth::hashPassword($password), $user['id']]);
        }
        RateLimiter::clear('login', $login);
        Auth::login($user, !empty($_POST['remember']));
        unset($_SESSION['_old']);
        redirect($retour ?: '/jeux/belote/');
    }

    public function logout(): void
    {
        Auth::logout();
        flash('info', 'Vous êtes déconnecté. À bientôt !');
        redirect('/');
    }

    /** N'accepte qu'un chemin interne (évite les redirections vers un autre site). */
    private function safeReturn(mixed $value): string
    {
        $v = (string) $value;
        return (preg_match('#^/[^/\\\\]#', $v) || $v === '/') ? $v : '';
    }

    /* ---------- Mot de passe oublié ---------- */

    public function forgotForm(): void
    {
        View::show('auth/forgot', ['title' => 'Mot de passe oublié', 'sent' => false, 'noindex' => true]);
    }

    public function forgot(): void
    {
        $email = mb_strtolower(trim((string) ($_POST['email'] ?? '')));
        if (!RateLimiter::tooMany('forgot', $email, 3, 10, 60)) {
            RateLimiter::hit('forgot', $email);
            $user = User::findByEmail($email);
            if ($user && $user['status'] === 'active') {
                $token = Auth::createResetToken((int) $user['id']);
                Mailer::send($user['email'], 'mot-de-passe', [
                    'username' => $user['username'], 'link' => url('/nouveau-mot-de-passe/?jeton=' . $token),
                    'minutes' => (int) config('security.reset_token_minutes', 60),
                ]);
            }
        }
        View::show('auth/forgot', ['title' => 'Mot de passe oublié', 'sent' => true, 'noindex' => true]);
    }

    public function resetForm(): void
    {
        $token = (string) ($_GET['jeton'] ?? '');
        if (!Auth::findResetToken($token)) {
            View::show('errors/message', ['title' => 'Lien expiré', 'noindex' => true, 'message' => 'Ce lien n\'est plus valable. Faites une nouvelle demande.',
                'action' => ['/mot-de-passe-oublie/', 'Nouvelle demande']], 410);
        }
        View::show('auth/reset', ['title' => 'Nouveau mot de passe', 'token' => $token, 'errors' => [], 'noindex' => true]);
    }

    public function reset(): void
    {
        $token = (string) ($_POST['jeton'] ?? '');
        $row = Auth::findResetToken($token);
        if (!$row) redirect('/mot-de-passe-oublie/');
        $password = (string) ($_POST['password'] ?? '');
        $min = (int) config('security.password_min_length', 12);
        $errors = [];
        if (mb_strlen($password) < $min) $errors['password'] = "Le mot de passe doit contenir au moins {$min} caractères.";
        elseif ($password !== ($_POST['password_confirm'] ?? '')) $errors['password_confirm'] = 'Les deux mots de passe ne sont pas identiques.';
        if ($errors) View::show('auth/reset', ['title' => 'Nouveau mot de passe', 'token' => $token, 'errors' => $errors, 'noindex' => true], 422);

        DB::transaction(static function () use ($row, $password) {
            DB::run('UPDATE users SET password_hash = ? WHERE id = ?', [Auth::hashPassword($password), $row['user_id']]);
            DB::run('UPDATE password_resets SET used_at = ? WHERE id = ?', [DB::now(), $row['id']]);
            DB::run('DELETE FROM user_sessions WHERE user_id = ?', [$row['user_id']]);
        });
        flash('success', 'Votre mot de passe a été changé. Vous pouvez vous connecter.');
        redirect('/connexion/');
    }
}
