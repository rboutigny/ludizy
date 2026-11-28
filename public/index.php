<?php
/** Ludizy : contrôleur frontal. Nginx envoie ici toute adresse qui n'est pas un fichier (CSS, JS, images). */
declare(strict_types=1);

// Serveur de développement PHP (php -S) : laisser passer les fichiers existants (CSS, JS, images).
if (PHP_SAPI === 'cli-server' && is_file(__DIR__ . parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH))) return false;

require dirname(__DIR__) . '/app/bootstrap.php';

use Ludizy\Core\Router;
use Ludizy\Core\Session;
use Ludizy\Services\Auth;

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: SAMEORIGIN');

Session::start();
Auth::user(); // charge le membre (et le cookie « rester connecté ») avant tout affichage

$router = new Router();
require dirname(__DIR__) . '/app/routes.php';
$router->dispatch($_SERVER['REQUEST_METHOD'] ?? 'GET', $_SERVER['REQUEST_URI'] ?? '/');
