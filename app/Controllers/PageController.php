<?php
declare(strict_types=1);

namespace Ludizy\Controllers;

use Ludizy\Core\View;
use Ludizy\Models\Game;
use Ludizy\Services\GameServer;

/** Accueil et pages d'information. */
final class PageController
{
    public function home(): void
    {
        View::show('home', [
            'title' => 'Jeux de cartes gratuits en ligne – Ludizy',
            'description' => 'Jouez gratuitement à la belote, seul ou entre amis, et découvrez progressivement vos jeux préférés sur Ludizy.',
            'games' => Game::catalogue(),
            'live' => GameServer::stats(),
            'members' => Game::members(),
            'fullTitle' => true,
        ]);
    }

    public function games(): void
    {
        View::show('games/index', ['title' => 'Tous les jeux', 'description' => 'Belote gratuite en ligne et bientôt coinche, tarot, bridge, poker, rami et jeux de société. Sans téléchargement.', 'games' => Game::catalogue()]);
    }

    public function fairness(): void
    {
        View::show('pages/jeu-equitable', ['title' => 'Jeu équitable : distribution vérifiable', 'description' => 'Comment Ludizy prouve que les cartes ne sont pas modifiées après le mélange, et comment le vérifier vous-même.']);
    }

    public function ranking(): void
    {
        View::show('pages/classements', ['title' => 'Classement de la belote', 'ranking' => Game::ranking('belote')]);
    }

    public function static(): void
    {
        $path = trim((string) parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH), '/');
        $pages = [
            'aide' => 'Aide et questions fréquentes',
            'mentions-legales' => 'Mentions légales',
            'cgu' => "Conditions générales d'utilisation",
            'confidentialite' => 'Politique de confidentialité',
            'charte' => 'Charte de bonne conduite',
        ];
        if (!isset($pages[$path])) View::show('errors/message', ['title' => 'Page introuvable', 'message' => "Cette page n'existe pas."], 404);
        View::show('pages/' . $path, ['title' => $pages[$path]]);
    }
}
