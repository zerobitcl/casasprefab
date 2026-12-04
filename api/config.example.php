<?php
/**
 * Copia este archivo como config.php (no se sube a git).
 * Genera el hash de tu clave del dashboard en el servidor:
 *   php -r "echo password_hash('tu-clave', PASSWORD_DEFAULT), PHP_EOL;"
 */
return [
    'password_hash' => '$2y$12$reemplaza-este-hash',

    // Correo donde llegan las notificaciones de nuevos contactos
    'notify_email' => 'eduardorojas@outlook.cl',

    // Remitente del aviso (idealmente del mismo dominio en tu hosting)
    'mail_from' => 'no-reply@casasprefabricadascoquimbo.cl',
    'mail_from_name' => 'PrefabCoquimbo',

    // Opcional: si prefieres enviar vía SMTP autenticado (recomendado en Hostinger).
    // Si 'host' queda vacío, se usa la función mail() de PHP.
    'smtp' => [
        'host' => '',
        'port' => 465,
        'encryption' => 'ssl', // 'ssl' (465) o 'tls' (587)
        'username' => '',
        'password' => '',
    ],
];
