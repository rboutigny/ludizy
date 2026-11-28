<?php
/** Gabarit commun. Variables : $title, $description, $content, $noindex, $bodyClass, $fullTitle, $user. */
$pageTitle = !empty($fullTitle) ? $title : ($title . ' | Ludizy');
$comfortDefault = $user ? (int) ($user['comfort_mode'] ?? 0) : null;
$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$nav = ['/' => 'Accueil', '/jeux/' => 'Jeux', '/classements/' => 'Classements', '/jeu-equitable/' => 'Jeu équitable', '/aide/' => 'Aide'];
?><!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title><?= e($pageTitle) ?></title>
<meta name="description" content="<?= e($description ?? 'Ludizy : jeux de cartes gratuits en ligne, sans jetons, sans limites, sans téléchargement.') ?>">
<?php if (!empty($noindex)): ?><meta name="robots" content="noindex"><?php endif; ?>
<link rel="canonical" href="<?= e(url($path)) ?>">
<meta property="og:title" content="<?= e($pageTitle) ?>">
<meta property="og:description" content="<?= e($description ?? 'Jouez gratuitement à la belote, seul ou entre amis.') ?>">
<meta property="og:type" content="website">
<meta property="og:image" content="<?= e(url('/assets/img/og-ludizy.png')) ?>">
<meta name="csrf-token" content="<?= e(\Ludizy\Core\Csrf::token()) ?>">
<meta name="theme-color" content="#24213D">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Poppins:wght@600;700;800&display=swap">
<link rel="stylesheet" href="<?= asset('css/ludizy.css') ?>">
<?php if (str_contains($bodyClass ?? '', 'page-table')): ?><link rel="stylesheet" href="<?= asset('css/belote.css') ?>"><?php endif; ?>
<script>
/* Mode confort appliqué avant l'affichage (préférence du compte, sinon de l'appareil). */
(function(){var d=<?= $comfortDefault === null ? 'null' : $comfortDefault ?>,v=null;try{v=localStorage.getItem('ludizy-confort');}catch(e){}
var on=d!==null?d===1:v==='1';if(on)document.documentElement.classList.add('confort');})();
</script>
</head>
<body class="<?= e($bodyClass ?? '') ?>">
<a class="skip" href="#contenu">Aller au contenu</a>
<header class="site-header">
  <div class="container header-inner">
    <a class="logo" href="/" aria-label="Ludizy, accueil">
      <span class="logo-mark" aria-hidden="true">♠</span>
      <span class="logo-text">Ludi<em>zy</em><small>Le plaisir de jouer ensemble</small></span>
    </a>
    <nav class="main-nav" aria-label="Navigation principale">
      <?php foreach ($nav as $href => $label): ?>
        <a href="<?= $href ?>" <?= ($href === '/' ? $path === '/' : str_starts_with($path, $href)) ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
      <?php endforeach; ?>
    </nav>
    <div class="header-actions">
      <button type="button" class="btn btn-ghost btn-sm" id="toggleConfort" aria-pressed="false" title="Agrandit les cartes et les textes, renforce les contrastes">
        <span aria-hidden="true">A+</span> Mode confort
      </button>
      <?php if ($user): ?>
        <a class="btn btn-ghost btn-sm" href="/mon-compte/"><span class="avatar-sm" aria-hidden="true"><?= e(\Ludizy\Controllers\AccountController::AVATARS[$user['avatar'] ?? 'trefle'] ?? '♣') ?></span> <?= e($user['username']) ?></a>
        <form method="post" action="/deconnexion/" class="inline"><?= csrf_field() ?><button class="btn btn-link btn-sm" type="submit">Se déconnecter</button></form>
      <?php else: ?>
        <a class="btn btn-outline btn-sm" href="/connexion/">Se connecter</a>
        <a class="btn btn-orange btn-sm" href="/inscription/">S'inscrire gratuitement</a>
      <?php endif; ?>
    </div>
  </div>
</header>
<main id="contenu">
<?php foreach (flash() ?? [] as $f): ?>
  <div class="container"><div class="alert alert-<?= e($f['type']) ?>" role="status"><?= e($f['message']) ?></div></div>
<?php endforeach; ?>
<?= $content ?>
</main>
<footer class="site-footer">
  <div class="container footer-inner">
    <div>
      <strong class="footer-brand">Ludi<em>zy</em></strong>
      <p>Sans jetons. Sans limites. Sans téléchargement.<br>Aucun argent misé, aucun gain : uniquement le plaisir du jeu.</p>
    </div>
    <nav aria-label="Informations">
      <a href="/jeux/belote/regles/">Règles de la belote</a>
      <a href="/jeu-equitable/">Jeu équitable</a>
      <a href="/charte/">Charte de bonne conduite</a>
      <a href="/aide/">Aide</a>
    </nav>
    <nav aria-label="Mentions">
      <a href="/mentions-legales/">Mentions légales</a>
      <a href="/cgu/">Conditions d'utilisation</a>
      <a href="/confidentialite/">Confidentialité</a>
    </nav>
  </div>
  <p class="container copyright">© <?= date('Y') ?> Ludizy · Devialis</p>
</footer>
<script src="<?= asset('js/site.js') ?>" defer></script>
</body>
</html>
