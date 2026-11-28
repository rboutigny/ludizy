<?php
/** Petites fonctions utilisées partout (vues comprises). */
declare(strict_types=1);

function config(string $key, mixed $default = null): mixed
{
    $value = $GLOBALS['ludizy_config'];
    foreach (explode('.', $key) as $part) {
        if (!is_array($value) || !array_key_exists($part, $value)) return $default;
        $value = $value[$part];
    }
    return $value;
}

/** Échappement HTML : toute donnée affichée passe par e(). */
function e(mixed $value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function url(string $path = '/'): string
{
    return rtrim((string) config('app_url'), '/') . $path;
}

function asset(string $path): string
{
    return '/assets/' . ltrim($path, '/') . '?v=' . rawurlencode((string) config('assets_version', '1'));
}

function csrf_field(): string
{
    return '<input type="hidden" name="_csrf" value="' . e(\Ludizy\Core\Csrf::token()) . '">';
}

function old(string $key, string $default = ''): string
{
    return e($_SESSION['_old'][$key] ?? $default);
}

function redirect(string $path, int $code = 302): never
{
    header('Location: ' . $path, true, $code);
    exit;
}

function flash(?string $type = null, ?string $message = null): ?array
{
    if ($type !== null) { $_SESSION['_flash'][] = ['type' => $type, 'message' => $message]; return null; }
    $all = $_SESSION['_flash'] ?? [];
    unset($_SESSION['_flash']);
    return $all;
}

function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

function level_label(string $level): string
{
    return ['debutant' => 'Débutant', 'intermediaire' => 'Intermédiaire', 'expert' => 'Expert'][$level] ?? $level;
}
