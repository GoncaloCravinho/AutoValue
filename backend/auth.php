<?php

declare(strict_types=1);

require_once __DIR__ . '/database.php';


// Password management

function hash_password(string $password): string
{
    return password_hash($password, PASSWORD_ARGON2ID);
}


function verify_password(
    string $password,
    string $hashedPassword
): bool {
    return password_verify($password, $hashedPassword);
}


// Session configuration

const SESSION_EXPIRE_SECONDS = 1800;


function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    ini_set('session.use_trans_sid', '0');
    ini_set(
        'session.gc_maxlifetime',
        (string) SESSION_EXPIRE_SECONDS
    );

    session_name('AUTOVALUE_SESSION');

    $isHttps = !empty($_SERVER['HTTPS'])
        && $_SERVER['HTTPS'] !== 'off';

    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => $isHttps,
        'httponly' => true,
        'samesite' => 'Lax'
    ]);

    if (!session_start()) {
        throw new RuntimeException('Unable to start session.');
    }
}


// Create authenticated session

function create_authenticated_session(int $userId): void
{
    start_session();

    $_SESSION = [];

    if (!session_regenerate_id(true)) {
        throw new RuntimeException(
            'Unable to regenerate session ID.'
        );
    }

    $_SESSION['user_id'] = $userId;
    $_SESSION['expires_at'] = time() + SESSION_EXPIRE_SECONDS;
    $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
}


// Destroy session

function destroy_session(): void
{
    start_session();

    $_SESSION = [];

    $params = session_get_cookie_params();

    setcookie(session_name(), '', [
        'expires' => time() - 3600,
        'path' => $params['path'],
        'domain' => $params['domain'],
        'secure' => $params['secure'],
        'httponly' => $params['httponly'],
        'samesite' => $params['samesite']
    ]);

    if (!session_destroy()) {
        throw new RuntimeException('Unable to destroy session.');
    }
}


// Get authenticated user ID

function get_authenticated_user_id(): ?int
{
    start_session();

    $userId = $_SESSION['user_id'] ?? null;
    $expiresAt = $_SESSION['expires_at'] ?? null;

    if (!is_int($userId) || !is_int($expiresAt)) {
        return null;
    }

    if (time() >= $expiresAt) {
        destroy_session();

        return null;
    }

    return $userId;
}


// Get authenticated user

function get_authenticated_user(): ?array
{
    $userId = get_authenticated_user_id();

    if ($userId === null) {
        return null;
    }

    $db = get_db();

    $stmt = $db->prepare(
        'SELECT id, name, email, created_at
         FROM users
         WHERE id = :id'
    );

    $stmt->execute(['id' => $userId]);

    $user = $stmt->fetch();

    if ($user === false) {
        destroy_session();

        return null;
    }

    return $user;
}


// CSRF protection

function get_csrf_token(): string
{
    start_session();

    if (!isset($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }

    return $_SESSION['csrf_token'];
}


function verify_csrf_token(?string $token): bool
{
    start_session();

    $storedToken = $_SESSION['csrf_token'] ?? null;

    if ($token === null || !is_string($storedToken)) {
        return false;
    }

    return hash_equals($storedToken, $token);
}