<?php

declare(strict_types=1);

$databasePath = __DIR__ . '/autovalue-php.db';
$schemaPath = __DIR__ . '/schema.sql';
$uploadPath = __DIR__ . '/../public/uploads';


// Initialize upload directory

if (!is_dir($uploadPath)) {
    if (!mkdir($uploadPath, 0755, true)) {
        fwrite(STDERR, "Unable to create upload directory.\n");
        exit(1);
    }

    echo "Upload directory created successfully.\n";
}

if (!is_writable($uploadPath)) {
    fwrite(STDERR, "Upload directory is not writable.\n");
    exit(1);
}


// Preserve existing database

if (file_exists($databasePath)) {
    echo "Database already exists.\n";
    exit(0);
}


// Read database schema

$schema = file_get_contents($schemaPath);

if ($schema === false || trim($schema) === '') {
    fwrite(STDERR, "Unable to read database schema.\n");
    exit(1);
}


// Initialize database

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