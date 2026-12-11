<?php

declare(strict_types=1);

require_once __DIR__ . '/auth.php';


// Send JSON response

function json_response(array $data, int $status = 200): never
{
    http_response_code($status);

    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');

    echo json_encode(
        $data,
        JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR
    );

    exit;
}


// Read JSON request body

function read_json(): array
{
    $body = file_get_contents('php://input');

    try {
        $data = json_decode(
            $body,
            false,
            512,
            JSON_THROW_ON_ERROR
        );
    } catch (JsonException $error) {
        json_response([
            'detail' => 'Invalid JSON body.'
        ], 400);
    }

    if (!$data instanceof stdClass) {
        json_response([
            'detail' => 'JSON body must be an object.'
        ], 400);
    }

    return (array) $data;
}


// Require authenticated user

function require_auth(): array
{
    $user = get_authenticated_user();

    if ($user === null) {
        json_response([
            'detail' => 'Authentication required or session expired.'
        ], 401);
    }

    return $user;
}


// Require valid CSRF token

function require_csrf(): void
{
    $token = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;

    if (!verify_csrf_token($token)) {
        json_response([
            'detail' => 'Invalid or missing CSRF token.'
        ], 403);
    }
}