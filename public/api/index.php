<?php

declare(strict_types=1);

require_once __DIR__ . '/../../backend/users.php';


$method = $_SERVER['REQUEST_METHOD'];
$path = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);


try {
    switch ($method . ' ' . $path) {

        // Health check

        case 'GET /api/health':
            json_response(['status' => 'ok']);

        // CSRF token

        case 'GET /api/csrf':
            get_authenticated_user_id();

            json_response([
                'csrf_token' => get_csrf_token()
            ]);

        // User registration

        case 'POST /api/users/register':
            register_user();

        // User login

        case 'POST /api/users/login':
            login_user();

        // User logout

        case 'POST /api/users/logout':
            logout_user();

        // Authenticated user profile

        case 'GET /api/users/me':
            get_my_profile();

        // Update authenticated user profile

        case 'PATCH /api/users/me':
            update_profile();

        // Unknown endpoint

        default:
            json_response([
                'detail' => 'Endpoint not found.'
            ], 404);
    }

} catch (Throwable $error) {
    error_log($error->getMessage());

    json_response([
        'detail' => 'Internal server error.'
    ], 500);
}