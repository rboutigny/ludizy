<?php /** Habillage commun des e-mails (charte Ludizy). Variables : $subject, $body. */ ?>
<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><title><?= e($subject) ?></title></head>
<body style="margin:0;background:#F7F5FC;font-family:Arial,Helvetica,sans-serif;color:#24213D">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F5FC;padding:24px 12px">
<tr><td align="center">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden">
    <tr><td style="background:#24213D;padding:20px 28px;font-size:26px;font-weight:bold;color:#ffffff">♠ Ludi<span style="color:#EDA538">zy</span>
      <div style="font-size:14px;font-weight:normal;color:#d9d4f2">Le plaisir de jouer ensemble</div></td></tr>
    <tr><td style="padding:28px;font-size:18px;line-height:1.55"><?= $body ?></td></tr>
    <tr><td style="padding:18px 28px;background:#f1eefa;font-size:13px;color:#5b5675;line-height:1.5">
      Ludizy : jeux de cartes gratuits en ligne, sans jetons et sans argent.<br>
      Vous recevez ce message à la suite d'une action sur votre compte Ludizy.
    </td></tr>
  </table>
</td></tr></table>
</body></html>
