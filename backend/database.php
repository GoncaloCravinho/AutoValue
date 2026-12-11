<?php

declare(strict_types=1);

function get_db(): PDO
{
    static $pdo = null;

    if ($pdo === null) {
        $databasePath = __DIR__ . '/autovalue-php.db';

        if (!is_file($databasePath)) {
            throw new RuntimeException('Database not initialized.');
        }

        $pdo = new PDO(
            'sqlite:' . $databasePath,
            null,
            null,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC
            ]
        );

        $pdo->exec('PRAGMA foreign_keys = ON');
    }

    return $pdo;
}