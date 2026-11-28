<?php
declare(strict_types=1);

namespace Ludizy\Controllers;

use Ludizy\Core\View;
use Ludizy\Services\Auth;

/** Pages de la belote : présentation, règles, entraînement, salon et table. */
final class GameController
{
    public function belote(): void
    {
        View::show('games/belote', [
            'title' => 'Belote gratuite en ligne, sans téléchargement',
            'description' => 'Jouez à la belote gratuitement : contre l\'ordinateur, avec des joueurs de votre niveau ou entre amis sur une table privée. Sans jetons, sans limite.',
        ]);
    }

    public function rules(): void
    {
        View::show('games/belote-regles', [
            'title' => 'Règles de la belote classique',
            'description' => 'Les règles de la belote expliquées simplement : distribution, prise, valeur des cartes, obligations, belote-rebelote, capot et décompte des points.',
        ]);
    }

    /** Entraînement contre 3 robots : ouvert aux invités, sans compte. */
    public function training(): void
    {
        View::show('games/table', [
            'title' => 'Belote contre l\'ordinateur',
            'description' => 'Entraînez-vous à la belote contre trois robots, gratuitement et sans inscription.',
            'mode' => 'training', 'bodyClass' => 'page-table',
        ]);
    }

    /** Salon multijoueur : compte vérifié requis (§02). */
    public function lobby(): void
    {
        Auth::requireLogin();
        View::show('games/table', ['title' => 'Salon de belote', 'mode' => 'lobby', 'noindex' => false, 'bodyClass' => 'page-table',
            'description' => 'Rejoignez une table de belote à votre niveau, lancez une partie rapide ou créez une table privée pour vos amis.']);
    }

    /** Table précise (?salle=…) ou invitation par lien (?invitation=…). */
    public function table(): void
    {
        Auth::requireLogin();
        View::show('games/table', ['title' => 'Table de belote', 'mode' => 'table', 'noindex' => true, 'bodyClass' => 'page-table']);
    }
}
