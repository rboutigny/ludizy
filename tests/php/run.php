<?php
/**
 * Tests PHP sans dépendance : php tests/php/run.php
 * Vérifie notamment que les jetons de jeu émis par PHP sont acceptés par le serveur Node.js.
 */
declare(strict_types=1);

define('LUDIZY_ROOT', dirname(__DIR__, 2));
$GLOBALS['ludizy_config'] = ['game_server' => ['token_secret' => str_repeat('s', 40), 'token_ttl' => 300], 'app_url' => 'http://localhost'];
require LUDIZY_ROOT . '/app/helpers.php';
require LUDIZY_ROOT . '/app/Services/GameToken.php';

use Ludizy\Services\GameToken;

$fails = 0;
$check = static function (string $label, bool $ok) use (&$fails): void {
    echo ($ok ? '✓ ' : '✗ ') . $label . "\n";
    if (!$ok) $fails++;
};

// 1. Jeton membre vérifié par le code Node.js
$_SESSION = [];
$issued = GameToken::issue(['id' => 42, 'username' => 'Josiane', 'level_declared' => 'expert']);
$node = sprintf("const a=require(%s);console.log(JSON.stringify(a.verify(process.argv[1], %s)))",
    json_encode(LUDIZY_ROOT . '/game-server/src/core/auth.js'), json_encode(str_repeat('s', 40)));
$out = json_decode((string) shell_exec('node -e ' . escapeshellarg($node) . ' ' . escapeshellarg($issued['token'])), true);
$check('jeton membre accepté par le serveur de jeu', ($out['id'] ?? null) === '42' && ($out['name'] ?? '') === 'Josiane' && ($out['guest'] ?? true) === false);

// 2. Jeton altéré refusé
$bad = substr($issued['token'], 0, -2) . 'xx';
$out = json_decode((string) shell_exec('node -e ' . escapeshellarg($node) . ' ' . escapeshellarg($bad)), true);
$check('jeton altéré refusé', $out === null);

// 3. Invité : identifiant stable pendant la session
$g1 = GameToken::issue(null);
$g2 = GameToken::issue(null);
$check('invité : même identifiant dans la session', $g1['user']['id'] === $g2['user']['id'] && $g1['user']['guest'] === true);

// 4. Secret trop court refusé
try { GameToken::sign(['sub' => '1'], 'court'); $check('secret trop court refusé', false); }
catch (RuntimeException) { $check('secret trop court refusé', true); }

echo $fails ? "\n{$fails} échec(s)\n" : "\nTous les tests PHP passent.\n";
exit($fails ? 1 : 0);
