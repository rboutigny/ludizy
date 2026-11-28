<?php
declare(strict_types=1);

namespace Ludizy\Services;

/**
 * Envoi des e-mails transactionnels (§16). Modèles dans emails/*.php.
 * Pilotes : 'smtp' (OVH ou autre fournisseur), 'mail' (fonction PHP), 'log' (fichiers .eml dans storage/mails).
 */
final class Mailer
{
    /** @param array $vars variables passées au modèle */
    public static function send(string $to, string $template, array $vars = []): bool
    {
        $vars += ['appUrl' => rtrim((string) config('app_url'), '/')];
        $mail = (static function (string $__file, array $__vars): array {
            extract($__vars, EXTR_SKIP);
            return require $__file;
        })(LUDIZY_ROOT . '/emails/' . $template . '.php', $vars);
        $html = self::wrap($mail['subject'], $mail['html']);
        try {
            return match ((string) config('mail.driver', 'log')) {
                'smtp' => self::smtp($to, $mail['subject'], $html, $mail['text']),
                'mail' => self::phpMail($to, $mail['subject'], $html, $mail['text']),
                default => self::log($to, $mail['subject'], $html, $mail['text']),
            };
        } catch (\Throwable $e) {
            error_log('[mail] ' . $e->getMessage());
            return false;
        }
    }

    private static function wrap(string $subject, string $body): string
    {
        ob_start();
        require LUDIZY_ROOT . '/emails/_layout.php';
        return (string) ob_get_clean();
    }

    private static function encodeHeader(string $s): string
    {
        return '=?UTF-8?B?' . base64_encode($s) . '?=';
    }

    private static function build(string $to, string $subject, string $html, string $text): array
    {
        $boundary = 'lz_' . bin2hex(random_bytes(8));
        $from = (string) config('mail.from_email');
        $headers = [
            'From: ' . self::encodeHeader((string) config('mail.from_name', 'Ludizy')) . " <{$from}>",
            "To: <{$to}>",
            'Subject: ' . self::encodeHeader($subject),
            'Date: ' . date(DATE_RFC2822),
            'Message-ID: <' . bin2hex(random_bytes(12)) . '@' . (parse_url((string) config('app_url'), PHP_URL_HOST) ?: 'ludizy.com') . '>',
            'MIME-Version: 1.0',
            "Content-Type: multipart/alternative; boundary=\"{$boundary}\"",
        ];
        $body = "--{$boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
            . "--{$boundary}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
            . "--{$boundary}--\r\n";
        return [$headers, $body];
    }

    private static function log(string $to, string $subject, string $html, string $text): bool
    {
        [$headers, $body] = self::build($to, $subject, $html, $text);
        $file = LUDIZY_ROOT . '/storage/mails/' . date('Ymd-His') . '-' . bin2hex(random_bytes(3)) . '.eml';
        return file_put_contents($file, implode("\r\n", $headers) . "\r\n\r\n" . $body) !== false;
    }

    private static function phpMail(string $to, string $subject, string $html, string $text): bool
    {
        [$headers, $body] = self::build($to, $subject, $html, $text);
        $headers = array_filter($headers, static fn ($h) => !str_starts_with($h, 'To:') && !str_starts_with($h, 'Subject:'));
        return mail($to, self::encodeHeader($subject), $body, implode("\r\n", $headers));
    }

    /** Client SMTP minimal (SSL ou STARTTLS, AUTH LOGIN). */
    private static function smtp(string $to, string $subject, string $html, string $text): bool
    {
        $c = config('mail.smtp');
        $host = ($c['encryption'] === 'ssl' ? 'ssl://' : '') . $c['host'];
        $fp = stream_socket_client("{$host}:{$c['port']}", $errno, $errstr, 15);
        if (!$fp) throw new \RuntimeException("SMTP : connexion impossible ({$errstr})");
        stream_set_timeout($fp, 15);
        $read = static function () use ($fp): string {
            $data = '';
            while (($line = fgets($fp, 515)) !== false) { $data .= $line; if (isset($line[3]) && $line[3] === ' ') break; }
            return $data;
        };
        $cmd = static function (string $command, array $expect) use ($fp, $read): string {
            if ($command !== '') fwrite($fp, $command . "\r\n");
            $resp = $read();
            if (!in_array((int) substr($resp, 0, 3), $expect, true)) throw new \RuntimeException('SMTP : réponse inattendue « ' . trim($resp) . ' »');
            return $resp;
        };
        $ehlo = 'EHLO ' . (parse_url((string) config('app_url'), PHP_URL_HOST) ?: 'localhost');
        $cmd('', [220]);
        $cmd($ehlo, [250]);
        if ($c['encryption'] === 'tls') {
            $cmd('STARTTLS', [220]);
            if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) throw new \RuntimeException('SMTP : STARTTLS impossible');
            $cmd($ehlo, [250]);
        }
        if (!empty($c['username'])) {
            $cmd('AUTH LOGIN', [334]);
            $cmd(base64_encode($c['username']), [334]);
            $cmd(base64_encode($c['password']), [235]);
        }
        $cmd('MAIL FROM:<' . config('mail.from_email') . '>', [250]);
        $cmd("RCPT TO:<{$to}>", [250, 251]);
        $cmd('DATA', [354]);
        [$headers, $body] = self::build($to, $subject, $html, $text);
        $data = implode("\r\n", $headers) . "\r\n\r\n" . $body;
        $data = preg_replace('/^\./m', '..', $data);
        $cmd($data . "\r\n.", [250]);
        $cmd('QUIT', [221]);
        fclose($fp);
        return true;
    }
}
