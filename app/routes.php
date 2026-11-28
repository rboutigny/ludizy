<?php
/** Toutes les adresses du site (URL en français, terminées par « / »). */
use Ludizy\Controllers\{PageController, AuthController, AccountController, GameController, ApiController};
use Ludizy\Admin\Controllers\DashboardController;

/** @var \Ludizy\Core\Router $router */
$router->get('/', [PageController::class, 'home']);
$router->get('/jeux/', [PageController::class, 'games']);
$router->get('/jeux/belote/', [GameController::class, 'belote']);
$router->get('/jeux/belote/regles/', [GameController::class, 'rules']);
$router->get('/jeux/belote/contre-ordinateur/', [GameController::class, 'training']);
$router->get('/jeux/belote/salon/', [GameController::class, 'lobby']);
$router->get('/jeux/belote/table/', [GameController::class, 'table']);
$router->get('/jeu-equitable/', [PageController::class, 'fairness']);
$router->get('/classements/', [PageController::class, 'ranking']);
foreach (['aide', 'mentions-legales', 'cgu', 'confidentialite', 'charte'] as $page) {
    $router->get("/{$page}/", [PageController::class, 'static']);
}

$router->get('/inscription/', [AuthController::class, 'registerForm']);
$router->post('/inscription/', [AuthController::class, 'register']);
$router->get('/inscription/verifiez-vos-emails/', [AuthController::class, 'checkEmail']);
$router->get('/inscription/renvoyer/', [AuthController::class, 'resendForm']);
$router->post('/inscription/renvoyer/', [AuthController::class, 'resend']);
$router->get('/confirmation/', [AuthController::class, 'confirm']);
$router->get('/connexion/', [AuthController::class, 'loginForm']);
$router->post('/connexion/', [AuthController::class, 'login']);
$router->post('/deconnexion/', [AuthController::class, 'logout']);
$router->get('/mot-de-passe-oublie/', [AuthController::class, 'forgotForm']);
$router->post('/mot-de-passe-oublie/', [AuthController::class, 'forgot']);
$router->get('/nouveau-mot-de-passe/', [AuthController::class, 'resetForm']);
$router->post('/nouveau-mot-de-passe/', [AuthController::class, 'reset']);

$router->get('/mon-compte/', [AccountController::class, 'show']);
$router->post('/mon-compte/profil/', [AccountController::class, 'updateProfile']);
$router->post('/mon-compte/mot-de-passe/', [AccountController::class, 'updatePassword']);
$router->get('/mon-compte/export/', [AccountController::class, 'export']);
$router->post('/mon-compte/supprimer/', [AccountController::class, 'delete']);
$router->get('/joueur/{username}/', [AccountController::class, 'publicProfile']);

$router->post('/api/jeton-jeu/', [ApiController::class, 'gameToken']);
$router->post('/api/preferences/', [ApiController::class, 'preferences']);

$router->get('/admin/', [DashboardController::class, 'index']);
