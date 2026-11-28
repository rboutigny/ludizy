<?php
/** Confirmation de l'adresse e-mail. Variables : $username, $link, $hours. */
$button = '<p style="text-align:center;margin:28px 0"><a href="' . e($link) . '" style="background:#EDA538;color:#24213D;text-decoration:none;font-weight:bold;padding:14px 26px;border-radius:12px;display:inline-block;font-size:18px">Confirmer mon adresse</a></p>';
return [
    'subject' => 'Confirmez votre inscription sur Ludizy',
    'html' => '<p>Bonjour ' . e($username) . ',</p><p>Merci pour votre inscription sur Ludizy ! Pour activer votre compte, cliquez sur le bouton ci-dessous :</p>'
        . $button . '<p style="font-size:15px;color:#5b5675">Ce lien est valable ' . (int) $hours . ' heures. Si le bouton ne fonctionne pas, copiez cette adresse dans votre navigateur :<br>'
        . e($link) . '</p><p style="font-size:15px;color:#5b5675">Vous n\'êtes pas à l\'origine de cette inscription ? Ignorez simplement ce message.</p>',
    'text' => "Bonjour {$username},\n\nMerci pour votre inscription sur Ludizy ! Pour activer votre compte, ouvrez ce lien (valable {$hours} heures) :\n{$link}\n\nVous n'êtes pas à l'origine de cette inscription ? Ignorez ce message.",
];
