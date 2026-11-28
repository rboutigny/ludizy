<?php
/** Réinitialisation du mot de passe. Variables : $username, $link, $minutes. */
return [
    'subject' => 'Choisissez un nouveau mot de passe Ludizy',
    'html' => '<p>Bonjour ' . e($username) . ',</p><p>Vous avez demandé à changer votre mot de passe. Cliquez sur le bouton ci-dessous pour en choisir un nouveau :</p>'
        . '<p style="text-align:center;margin:28px 0"><a href="' . e($link) . '" style="background:#EDA538;color:#24213D;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:12px;display:inline-block;font-size:18px">Choisir un nouveau mot de passe</a></p>'
        . '<p style="font-size:15px;color:#5b5675">Ce lien est valable ' . (int) $minutes . ' minutes et ne peut servir qu\'une fois. Si vous n\'avez rien demandé, ignorez ce message : votre mot de passe actuel reste valable.</p>',
    'text' => "Bonjour {$username},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable {$minutes} minutes) :\n{$link}\n\nSi vous n'avez rien demandé, ignorez ce message.",
];
