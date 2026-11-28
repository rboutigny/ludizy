<?php
declare(strict_types=1);

namespace Ludizy\Core;

/** Gabarits PHP simples : une vue est insérée dans layout.php. */
final class View
{
    public static function render(string $view, array $data = [], string $layout = 'layout'): string
    {
        $base = str_starts_with($view, 'admin:') ? LUDIZY_ROOT . '/admin/Views/' : LUDIZY_ROOT . '/app/Views/';
        $view = preg_replace('/^admin:/', '', $view);
        $content = self::capture($base . $view . '.php', $data);
        if ($layout === '') return $content;
        return self::capture(LUDIZY_ROOT . '/app/Views/' . $layout . '.php', $data + ['content' => $content]);
    }

    private static function capture(string $file, array $data): string
    {
        extract($data, EXTR_SKIP);
        $user = \Ludizy\Services\Auth::user();
        ob_start();
        require $file;
        return (string) ob_get_clean();
    }

    public static function show(string $view, array $data = [], int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: text/html; charset=utf-8');
        echo self::render($view, $data);
        unset($_SESSION['_old']);
        exit;
    }
}
