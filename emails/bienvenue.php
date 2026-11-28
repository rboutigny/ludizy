<?php
/** Bienvenue après confirmation. Variables : $username, $appUrl. */
$link = $appUrl . '/jeux/belote/';
return [
    'subject' => 'Bienvenue sur Ludizy !',
    'html' => '<p>Bonjour ' . e($username) . ',</p><p>Votre compte est activé. Vous pouvez dès maintenant jouer à la belote, gratuitement et sans limite :</p>'
        . '<ul><li>contre des robots pour vous entraîner,</li><li>avec d\'autres joueurs de votre niveau,</li><li>ou entre amis, sur une table privée.</li></ul>'
        . '<p style="text-align:center;margin:28px 0"><a href="' . e($link) . '" style="background:#7657C6;color:#ffffff;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:12px;display:inline-block;font-size:18px">Jouer à la belote</a></p>'
        . '<p>Astuce : le <strong>mode confort</strong> agrandit les cartes et les textes. Il s\'active d\'un clic, en haut de chaque page.</p><p>À très bientôt autour du tapis vert !</p>',
    'text' => "Bonjour {$username},\n\nVotre compte est activé. Jouez à la belote gratuitement : {$link}\n\nAstuce : le mode confort agrandit les cartes et les textes.\n\nÀ très bientôt !",
];
