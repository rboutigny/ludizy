<?php
/**
 * Démarrage commun : configuration, chargement automatique des classes, erreurs, session.
 */
declare(strict_types=1);

define('LUDIZY_ROOT', dirname(__DIR__));

$configFile = __DIR__ . '/config/config.php';
if (!is_file($configFile)) {
    http_response_code(500);
    exit('Configuration manquante : copiez app/config/config.example.php en app/config/config.php.');
}
$GLOBALS['ludizy_config'] = require $configFile;

spl_autoload_register(static function (string $class): void {
    $prefixes = ['Ludizy\\Admin\\' => LUDIZY_ROOT . '/admin/', 'Ludizy\\' => __DIR__ . '/'];
    foreach ($prefixes as $prefix => $dir) {
        if (str_starts_with($class, $prefix)) {
            $file = $dir . str_replace('\\', '/', substr($class, strlen($prefix))) . '.php';
            if (is_file($file)) require $file;
            return;
        }
    }
});

require __DIR__ . '/helpers.php';

date_default_timezone_set('Europe/Paris');
mb_internal_encoding('UTF-8');

if (config('env') === 'development') {
    ini_set('display_errors', '1');
    error_reporting(E_ALL);
} else {
    ini_set('display_errors', '0');
    ini_set('log_errors', '1');
    ini_set('error_log', LUDIZY_ROOT . '/storage/logs/php-' . date('Y-m') . '.log');
}
