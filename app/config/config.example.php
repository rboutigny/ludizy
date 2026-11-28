<?php
/**
 * Ludizy : configuration. Copier ce fichier en config.php (jamais envoyé sur GitHub) et remplir les valeurs.
 * Ce dossier est hors du dossier public : il n'est pas accessible depuis le navigateur.
 */
return [
    'env'      => 'production',              // 'development' affiche les erreurs, 'production' les journalise
    'app_url'  => 'https://www.ludizy.com',  // sans / final
    'assets_version' => '0.1.0',             // à changer à chaque mise en ligne pour rafraîchir CSS/JS

    'db' => [
        'host'     => '127.0.0.1',
        'port'     => 3306,
        'name'     => 'ludizy',
        'user'     => 'ludizy_web',
        'password' => '',
    ],

    // Serveur de jeu Node.js
    'game_server' => [
        'public_url'   => 'https://www.ludizy.com',  // adresse vue par les navigateurs (Nginx relaie /socket.io/)
        'internal_url' => 'http://127.0.0.1:3001',   // adresse vue par PHP pour lire les compteurs réels
        'token_secret' => '',                        // même valeur que GAME_TOKEN_SECRET du serveur de jeu
        'token_ttl'    => 300,                       // durée de vie d'un jeton de jeu (secondes)
    ],

    'mail' => [
        'driver'     => 'smtp',          // 'smtp', 'mail' (fonction PHP) ou 'log' (développement : fichiers dans storage/mails)
        'from_email' => 'bonjour@ludizy.com',
        'from_name'  => 'Ludizy',
        'smtp' => [
            'host'       => 'ssl0.ovh.net',
            'port'       => 465,
            'encryption' => 'ssl',       // 'ssl' (465) ou 'tls' (587)
            'username'   => '',
            'password'   => '',
        ],
    ],

    'security' => [
        'min_age'               => 18,    // politique d'âge : à valider (cahier des charges §18)
        'password_min_length'   => 12,
        'email_token_hours'     => 48,
        'reset_token_minutes'   => 60,
        'remember_days'         => 30,
        'login_max_attempts'    => 5,     // par identifiant, sur 15 minutes
        'login_max_attempts_ip' => 30,    // par adresse IP, sur 15 minutes
    ],
];
