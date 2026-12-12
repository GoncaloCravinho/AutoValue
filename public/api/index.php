<?php

declare(strict_types=1);

require_once __DIR__ . '/../../backend/users.php';
require_once __DIR__ . '/../../backend/prediction.php';
require_once __DIR__ . '/../../backend/estimates.php';
require_once __DIR__ . '/../../backend/listings.php';
require_once __DIR__ . '/../../backend/images.php';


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

        // Vehicle price prediction

        case 'POST /api/predict':
            predict_vehicle();

        // Mileage insights

        case 'POST /api/insights/mileage':
            mileage_insights();

        // Save vehicle estimate

        case 'POST /api/estimates':
            save_estimate();

        // Authenticated user estimates

        case 'GET /api/estimates':
            get_my_estimates();

        // Create marketplace listing

        case 'POST /api/listings':
            create_listing();

        // All marketplace listings

        case 'GET /api/listings':
            get_listings();

        // Authenticated user listings

        case 'GET /api/listings/me':
            get_my_listings();

        // Dynamic marketplace routes

        default:

            // Upload listing image

            if (
                $method === 'POST'
                && preg_match(
                    '~\A/api/listings/([1-9][0-9]*)/image\z~',
                    $path,
                    $matches
                ) === 1
            ) {
                $listingId = filter_var(
                    $matches[1],
                    FILTER_VALIDATE_INT
                );

                if ($listingId === false) {
                    json_response([
                        'detail' => 'Invalid listing ID.'
                    ], 404);
                }

                upload_listing_image($listingId);
            }

            // Listing details, update and deletion

            if (
                preg_match(
                    '~\A/api/listings/([1-9][0-9]*)\z~',
                    $path,
                    $matches
                ) === 1
            ) {
                $listingId = filter_var(
                    $matches[1],
                    FILTER_VALIDATE_INT
                );

                if ($listingId === false) {
                    json_response([
                        'detail' => 'Invalid listing ID.'
                    ], 404);
                }

                switch ($method) {

                    // Marketplace listing details

                    case 'GET':
                        get_listing($listingId);

                    // Update marketplace listing

                    case 'PATCH':
                        update_listing($listingId);

                    // Delete marketplace listing

                    case 'DELETE':
                        delete_listing($listingId);
                }
            }

            // Unknown endpoint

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