<?php
declare(strict_types=1);

namespace Ludizy\Core;

/** Routeur minimal : chemins fixes ou avec paramètres {nom}. Les URL se terminent par « / » (SEO). */
final class Router
{
    private array $routes = [];

    public function get(string $path, array $handler): void { $this->routes[] = ['GET', $path, $handler]; }
    public function post(string $path, array $handler): void { $this->routes[] = ['POST', $path, $handler]; }

    public function dispatch(string $method, string $uri): void
    {
        $path = rawurldecode(parse_url($uri, PHP_URL_PATH) ?: '/');
        if ($method === 'GET' && $path !== '/' && !str_ends_with($path, '/') && !str_contains(basename($path), '.')) {
            $qs = parse_url($uri, PHP_URL_QUERY);
            redirect($path . '/' . ($qs ? '?' . $qs : ''), 301);
        }
        foreach ($this->routes as [$m, $pattern, $handler]) {
            $regex = '#^' . preg_replace('#\{(\w+)\}#', '(?P<$1>[^/]+)', $pattern) . '$#u';
            if (!preg_match($regex, $path, $match)) continue;
            if ($m !== $method && !($m === 'GET' && $method === 'HEAD')) continue;
            if ($method === 'POST' && !Csrf::check($_POST['_csrf'] ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null))) {
                http_response_code(419);
                View::show('errors/message', ['title' => 'Page expirée', 'message' => 'Le formulaire a expiré. Revenez en arrière, rechargez la page et réessayez.'], 419);
            }
            $params = array_filter($match, 'is_string', ARRAY_FILTER_USE_KEY);
            [$class, $action] = $handler;
            (new $class())->$action(...$params);
            return;
        }
        View::show('errors/message', ['title' => 'Page introuvable', 'message' => "Cette page n'existe pas ou n'est plus disponible."], 404);
    }
}
