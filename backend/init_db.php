<?php

declare(strict_types=1);

$databasePath = __DIR__ . '/autovalue-php.db';
$schemaPath = __DIR__ . '/schema.sql';

if (file_exists($databasePath)) {
    echo "Database already exists.\n";
    exit(0);
}

$schema = file_get_contents($schemaPath);

if ($schema === false || trim($schema) === '') {
    exit("Unable to read database schema.\n");
}

try {
    $pdo = new PDO(
        'sqlite:' . $databasePath,
        null,
        null,
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION
        ]
    );

    $pdo->exec('PRAGMA foreign_keys = ON');

    $pdo->beginTransaction();
    $pdo->exec($schema);
    $pdo->commit();

    echo "Database initialized successfully.\n";

} catch (Throwable $e) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }

    $pdo = null;

    if (is_file($databasePath)) {
        unlink($databasePath);
    }

    fwrite(STDERR, "Database initialization failed.\n");
    exit(1);
}