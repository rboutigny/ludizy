<?php
/** Donne le rôle administrateur à un membre existant : php database/creer-admin.php <pseudo> */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

$username = $argv[1] ?? '';
$n = \Ludizy\Core\Database::run('UPDATE users SET role = "admin" WHERE username = ? AND status = "active"', [$username])->rowCount();
echo $n ? "{$username} est maintenant administrateur.\n" : "Aucun membre actif nommé « {$username} ».\n";
exit($n ? 0 : 1);
