<?php
/**
 * Applique les migrations versionnées puis les données de référence.
 *   php database/migrate.php
 * Chaque fichier de database/migrations/ n'est appliqué qu'une fois (table schema_migrations).
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require dirname(__DIR__) . '/app/bootstrap.php';

use Ludizy\Core\Database as DB;

$pdo = DB::pdo();
$pdo->exec('CREATE TABLE IF NOT EXISTS schema_migrations (version VARCHAR(100) NOT NULL PRIMARY KEY, applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4');
$done = array_column(DB::all('SELECT version FROM schema_migrations'), 'version');

$runFile = static function (string $file) use ($pdo): void {
    $sql = preg_replace('/^\s*--.*$/m', '', (string) file_get_contents($file));
    foreach (array_filter(array_map('trim', preg_split('/;\s*$/m', $sql))) as $statement) {
        $pdo->exec($statement);
    }
};

$files = glob(__DIR__ . '/migrations/*.sql');
sort($files);
foreach ($files as $file) {
    $version = basename($file, '.sql');
    if (in_array($version, $done, true)) continue;
    echo "→ Migration {$version}… ";
    $runFile($file);
    DB::run('INSERT INTO schema_migrations (version) VALUES (?)', [$version]);
    echo "OK\n";
}

$seeds = glob(__DIR__ . '/seeds/*.sql');
sort($seeds);
foreach ($seeds as $file) {
    echo '→ Données de référence ' . basename($file) . '… ';
    $runFile($file);
    echo "OK\n";
}
echo "Base de données à jour.\n";
