<?php
/**
 * Seguimiento comercial. El archivo de clientes vive en /data, fuera de la web.
 * La clave del panel y configuración de correo viven en config.php (no se versiona).
 */

ini_set('display_errors', '0');

function json_out($code, $payload) {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('X-Robots-Tag: noindex, nofollow');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function data_dir() {
    $dir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'data';
    if (!is_dir($dir) && !mkdir($dir, 0775, true) && !is_dir($dir)) {
        json_out(500, ['ok' => false, 'error' => 'No se pudo preparar el almacenamiento']);
    }
    return $dir;
}

function load_config() {
    $path = __DIR__ . DIRECTORY_SEPARATOR . 'config.php';
    if (!is_file($path)) {
        json_out(500, ['ok' => false, 'error' => 'Falta la clave del panel']);
    }
    $cfg = require $path;
    return is_array($cfg) ? $cfg : [];
}

function load_config_optional() {
    $path = __DIR__ . DIRECTORY_SEPARATOR . 'config.php';
    if (!is_file($path)) {
        return [];
    }
    $cfg = require $path;
    return is_array($cfg) ? $cfg : [];
}

function read_json() {
    $raw = file_get_contents('php://input');
    if ($raw === false || strlen($raw) > 8192) {
        json_out(413, ['ok' => false, 'error' => 'Solicitud demasiado grande']);
    }
    if ($raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_out(400, ['ok' => false, 'error' => 'JSON inválido']);
    }
    return $data;
}

function clip($value, $max) {
    $s = trim((string) $value);
    $s = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F]/u', '', $s);
    if (function_exists('mb_strlen') && mb_strlen($s) > $max) {
        return mb_substr($s, 0, $max);
    }
    if (strlen($s) > $max) {
        return substr($s, 0, $max);
    }
    return $s;
}

function client_ip() {
    return $_SERVER['REMOTE_ADDR'] ?? '0';
}

function same_site_request() {
    $fetch = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? '';
    if ($fetch === 'cross-site') {
        return false;
    }
    if ($fetch === 'same-origin' || $fetch === 'same-site') {
        return true;
    }
    $host = strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? ''));
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        $originHost = strtolower((string) parse_url($origin, PHP_URL_HOST));
        return $originHost !== '' && $originHost === $host;
    }
    return true;
}

function start_session() {
    $dir = data_dir() . DIRECTORY_SEPARATOR . 'sessions';
    if (!is_dir($dir)) {
        mkdir($dir, 0775, true);
    }
    session_save_path($dir);
    session_name('prefab_panel');
    $https = !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off';
    session_set_cookie_params([
        'lifetime' => 60 * 60 * 24 * 14,
        'path' => '/',
        'secure' => $https,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function panel_token_ok() {
    $sent = $_SERVER['HTTP_X_PANEL_TOKEN'] ?? '';
    $real = $_SESSION['token'] ?? '';
    return $real !== '' && is_string($sent) && hash_equals($real, $sent);
}

function require_panel() {
    if (empty($_SESSION['ok']) || !panel_token_ok()) {
        json_out(401, ['ok' => false, 'error' => 'No autorizado']);
    }
    if (!same_site_request()) {
        json_out(403, ['ok' => false, 'error' => 'Origen no permitido']);
    }
}

function limit_path() {
    return data_dir() . DIRECTORY_SEPARATOR . 'limits.json';
}

function rate_allow($bucket, $max, $window) {
    $path = limit_path();
    $fh = fopen($path, 'c+');
    if (!$fh) {
        return true;
    }
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $all = json_decode($raw ?: '', true);
    if (!is_array($all)) {
        $all = [];
    }
    $now = time();
    $key = $bucket . '|' . client_ip();
    $hits = [];
    if (isset($all[$key]) && is_array($all[$key])) {
        foreach ($all[$key] as $ts) {
            if (is_int($ts) && $ts > $now - $window) {
                $hits[] = $ts;
            }
        }
    }
    $ok = count($hits) < $max;
    if ($ok) {
        $hits[] = $now;
    }
    $all[$key] = $hits;
    rewind($fh);
    ftruncate($fh, 0);
    fwrite($fh, json_encode($all));
    fflush($fh);
    flock($fh, LOCK_UN);
    fclose($fh);
    return $ok;
}

function with_leads($mutator) {
    $path = data_dir() . DIRECTORY_SEPARATOR . 'leads.json';
    $fh = fopen($path, 'c+');
    if (!$fh) {
        json_out(500, ['ok' => false, 'error' => 'No se pudo abrir el seguimiento']);
    }
    flock($fh, LOCK_EX);
    $raw = stream_get_contents($fh);
    $data = json_decode($raw ?: '', true);
    if (!is_array($data) || !isset($data['leads']) || !is_array($data['leads'])) {
        $data = ['leads' => []];
    }
    $result = $mutator($data);
    if (!empty($result['write'])) {
        $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        if ($json === false) {
            flock($fh, LOCK_UN);
            fclose($fh);
            json_out(500, ['ok' => false, 'error' => 'No se pudo guardar']);
        }
        rewind($fh);
        ftruncate($fh, 0);
        fwrite($fh, $json);
        fflush($fh);
    }
    flock($fh, LOCK_UN);
    fclose($fh);
    return $result;
}

function encode_mime_header($text) {
    return '=?UTF-8?B?' . base64_encode($text) . '?=';
}

function format_chile_time($iso) {
    try {
        $dt = new DateTimeImmutable($iso ?: 'now', new DateTimeZone('UTC'));
        $cl = $dt->setTimezone(new DateTimeZone('America/Santiago'));
        return $cl->format('d/m/Y H:i');
    } catch (Throwable $e) {
        return date('d/m/Y H:i');
    }
}

function smtp_read_line($fp) {
    $data = '';
    while ($str = fgets($fp, 515)) {
        $data .= $str;
        if (isset($str[3]) && $str[3] === ' ') {
            break;
        }
    }
    return $data;
}

function smtp_expect($fp, $codes) {
    $resp = smtp_read_line($fp);
    $code = (int) substr($resp, 0, 3);
    if (!in_array($code, (array) $codes, true)) {
        throw new RuntimeException('SMTP ' . trim($resp));
    }
    return $resp;
}

function smtp_cmd($fp, $cmd, $codes) {
    fwrite($fp, $cmd . "\r\n");
    return smtp_expect($fp, $codes);
}

function smtp_send_mail($smtp, $fromEmail, $fromName, $toEmail, $replyTo, $subject, $bodyText) {
    $host = trim((string) ($smtp['host'] ?? ''));
    $port = (int) ($smtp['port'] ?? 465);
    $enc = strtolower(trim((string) ($smtp['encryption'] ?? 'ssl')));
    $user = trim((string) ($smtp['username'] ?? ''));
    $pass = (string) ($smtp['password'] ?? '');

    $remote = ($enc === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $fp = @stream_socket_client($remote, $errno, $errstr, 6, STREAM_CLIENT_CONNECT);
    if (!$fp) {
        throw new RuntimeException("Conexión SMTP fallida: $errstr ($errno)");
    }
    stream_set_timeout($fp, 6);

    try {
        smtp_expect($fp, 220);
        $helo = preg_replace('/[^a-z0-9.-]/i', '', $_SERVER['HTTP_HOST'] ?? 'localhost') ?: 'localhost';
        smtp_cmd($fp, "EHLO $helo", 250);

        if ($enc === 'tls') {
            smtp_cmd($fp, 'STARTTLS', 220);
            if (!@stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) {
                throw new RuntimeException('No se pudo activar TLS en SMTP');
            }
            smtp_cmd($fp, "EHLO $helo", 250);
        }

        if ($user !== '' && $pass !== '') {
            smtp_cmd($fp, 'AUTH LOGIN', 334);
            smtp_cmd($fp, base64_encode($user), 334);
            smtp_cmd($fp, base64_encode($pass), 235);
        }

        $envelopeFrom = ($user !== '' && strpos($user, '@') !== false) ? $user : $fromEmail;
        smtp_cmd($fp, "MAIL FROM:<$envelopeFrom>", 250);
        smtp_cmd($fp, "RCPT TO:<$toEmail>", [250, 251]);
        smtp_cmd($fp, 'DATA', 354);

        $headers = [
            'Date: ' . date('r'),
            'From: ' . encode_mime_header($fromName) . " <$envelopeFrom>",
            "To: <$toEmail>",
            'Subject: ' . encode_mime_header($subject),
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: base64',
        ];
        if ($replyTo !== '') {
            $headers[] = "Reply-To: <$replyTo>";
        }

        $encodedBody = rtrim(chunk_split(base64_encode($bodyText), 76, "\r\n"));
        // Escapar puntos al inicio de línea según RFC 5321
        $message = implode("\r\n", $headers) . "\r\n\r\n" . $encodedBody . "\r\n.";
        fwrite($fp, $message . "\r\n");
        smtp_expect($fp, 250);
        smtp_cmd($fp, 'QUIT', 221);
    } finally {
        fclose($fp);
    }
}

function send_lead_notification($lead) {
    $cfg = load_config_optional();
    $to = trim((string) ($cfg['notify_email'] ?? 'eduardorojas@outlook.cl'));
    if ($to === '') {
        $to = 'eduardorojas@outlook.cl';
    }

    $host = preg_replace('/^www\./i', '', strtolower(preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? 'casasprefabricadascoquimbo.cl')));
    $fromEmail = trim((string) ($cfg['mail_from'] ?? ('no-reply@' . ($host ?: 'casasprefabricadascoquimbo.cl'))));
    $fromName = trim((string) ($cfg['mail_from_name'] ?? 'PrefabCoquimbo'));

    $nombre = trim(($lead['nombre'] ?? '') . ' ' . ($lead['apellido'] ?? ''));
    $tipo = $lead['tipo'] ?: 'Consulta';
    $comuna = $lead['comuna'] ?: 'Por definir';
    $recontacto = !empty($lead['recontacto']);

    $prefix = $recontacto ? '[PrefabCoquimbo · Recontacto]' : '[PrefabCoquimbo]';
    $subject = "$prefix $tipo en $comuna — $nombre";

    $lines = [
        $recontacto ? 'Un cliente volvió a solicitar contacto desde la web:' : 'Nueva solicitud de contacto desde casasprefabricadascoquimbo.cl:',
        '',
        'Nombre: ' . $nombre,
    ];
    if (!empty($lead['phone'])) {
        $lines[] = 'Teléfono / WhatsApp: ' . $lead['phone'];
    }
    if (!empty($lead['email'])) {
        $lines[] = 'Correo: ' . $lead['email'];
    }
    $lines[] = 'Proyecto: ' . $tipo;
    $lines[] = 'Comuna: ' . $comuna;
    if (!empty($lead['terreno'])) {
        $lines[] = 'Terreno: ' . $lead['terreno'];
    }
    if (!empty($lead['plazo'])) {
        $lines[] = 'Plazo: ' . $lead['plazo'];
    }
    if (!empty($lead['busca'])) {
        $lines[] = 'Uso / Qué busca: ' . $lead['busca'];
    }
    if (!empty($lead['estilo'])) {
        $lines[] = 'Formato / Estilo: ' . $lead['estilo'];
    }
    if (!empty($lead['layoutNote']) && $lead['layoutNote'] !== ($lead['estilo'] ?? '')) {
        $lines[] = 'Detalle modular: ' . $lead['layoutNote'];
    }
    if (!empty($lead['detalle'])) {
        $lines[] = '';
        $lines[] = 'Mensaje del cliente:';
        $lines[] = $lead['detalle'];
    }

    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $panelHost = $_SERVER['HTTP_HOST'] ?? 'www.casasprefabricadascoquimbo.cl';
    $lines[] = '';
    $lines[] = 'Página: ' . ($lead['page'] ?? '/');
    $lines[] = 'Fecha (Chile): ' . format_chile_time($lead['resubmittedAt'] ?? $lead['createdAt'] ?? '');
    $lines[] = 'Ver en dashboard: ' . $scheme . '://' . $panelHost . '/panel/';

    $bodyText = implode("\n", $lines);
    $replyTo = (!empty($lead['email']) && filter_var($lead['email'], FILTER_VALIDATE_EMAIL)) ? $lead['email'] : '';

    $smtp = $cfg['smtp'] ?? [];
    if (is_array($smtp) && !empty($smtp['host']) && !empty($smtp['username']) && !empty($smtp['password'])) {
        try {
            smtp_send_mail($smtp, $fromEmail, $fromName, $to, $replyTo, $subject, $bodyText);
            return ['ok' => true, 'method' => 'smtp'];
        } catch (Throwable $e) {
            return ['ok' => false, 'method' => 'smtp', 'error' => $e->getMessage()];
        }
    }

    $headers = [
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        'From: ' . encode_mime_header($fromName) . " <$fromEmail>",
        'X-Mailer: PrefabCoquimbo',
    ];
    if ($replyTo !== '') {
        $headers[] = "Reply-To: <$replyTo>";
    }

    $encodedBody = rtrim(chunk_split(base64_encode($bodyText), 76, "\n"));
    $sent = @mail($to, encode_mime_header($subject), $encodedBody, implode("\r\n", $headers), "-f$fromEmail");
    if (!$sent) {
        $sent = @mail($to, encode_mime_header($subject), $encodedBody, implode("\r\n", $headers));
    }

    return [
        'ok' => (bool) $sent,
        'method' => 'mail',
        'error' => $sent ? '' : 'mail() devolvió false en el servidor',
    ];
}
