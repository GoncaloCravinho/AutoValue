<?php

declare(strict_types=1);

require_once __DIR__ . '/prediction.php';


// Listing configuration

const MAX_ASKING_PRICE = 10000000;


// Validate asking price

function validate_asking_price(mixed $value): float
{
    if (
        (!is_int($value) && !is_float($value))
        || !is_finite((float) $value)
        || $value <= 0
        || $value > MAX_ASKING_PRICE
    ) {
        throw new InvalidArgumentException(
            'Invalid asking price.'
        );
    }

    return (float) $value;
}


// Validate listing description

function validate_description(mixed $value): ?string
{
    if ($value === null) {
        return null;
    }

    if (
        !is_string($value)
        || preg_match('/\A.{0,2000}\z/us', $value) !== 1
    ) {
        throw new InvalidArgumentException(
            'Description must not exceed 2000 characters.'
        );
    }

    return $value;
}


// Normalize listing response and calculate market category

function listing_response(array $listing): array
{
    $listing['id'] = (int) $listing['id'];
    $listing['user_id'] = (int) $listing['user_id'];
    $listing['year'] = (int) $listing['year'];
    $listing['power'] = (float) $listing['power'];
    $listing['mileage'] = (int) $listing['mileage'];

    $listing['asking_price'] =
        (float) $listing['asking_price'];

    $listing['estimated_price'] =
        $listing['estimated_price'] !== null
            ? (float) $listing['estimated_price']
            : null;

    $listing['created_at'] = str_replace(
        ' ',
        'T',
        $listing['created_at']
    );

    $estimatedPrice = $listing['estimated_price'];

    $listing['price_tolerance'] = null;
    $listing['market_category'] = null;

    // Calculate market price classification

    if (
        $estimatedPrice !== null
        && is_finite($estimatedPrice)
        && $estimatedPrice > 0
    ) {
        $tolerance = round(
            max(1000, $estimatedPrice * 0.05),
            2
        );

        $listing['price_tolerance'] = $tolerance;

        $lowerBound = $estimatedPrice - $tolerance;
        $upperBound = $estimatedPrice + $tolerance;

        if ($listing['asking_price'] < $lowerBound) {

            $listing['market_category'] = 'below_market';

        } elseif ($listing['asking_price'] > $upperBound) {

            $listing['market_category'] = 'above_market';

        } else {

            $listing['market_category'] = 'fair_market';
        }
    }

    return $listing;
}


// Find listing by ID

function find_listing(int $listingId): array
{
    $db = get_db();

    $stmt = $db->prepare(
        'SELECT * FROM listings WHERE id = :id'
    );

    $stmt->execute([
        'id' => $listingId
    ]);

    $listing = $stmt->fetch();

    if ($listing === false) {
        json_response([
            'detail' => 'Listing not found.'
        ], 404);
    }

    return $listing;
}


// Verify listing ownership

function require_listing_owner(
    array $listing,
    array $user
): void {

    if ((int) $listing['user_id'] !== (int) $user['id']) {

        json_response([
            'detail' => 'You are not allowed to modify this listing.'
        ], 403);
    }
}


// Create marketplace listing

function create_listing(): never
{
    $user = require_auth();

    require_csrf();

    $data = read_json();

    try {

        // Validate vehicle characteristics

        $car = validate_car_input($data);

        if (floor($car['mileage']) != $car['mileage']) {
            throw new InvalidArgumentException(
                'Mileage must be an integer.'
            );
        }

        $car['mileage'] = (int) $car['mileage'];

        $askingPrice = validate_asking_price(
            $data['asking_price'] ?? null
        );

        $description = validate_description(
            $data['description'] ?? null
        );

        // Calculate estimated market price on the server

        $prediction = run_prediction($car, 'predict');

    } catch (InvalidArgumentException $error) {

        json_response([
            'detail' => $error->getMessage()
        ], 422);
    }

    $estimatedPrice = $prediction['estimated_price'] ?? null;

    if (
        (!is_int($estimatedPrice) && !is_float($estimatedPrice))
        || !is_finite((float) $estimatedPrice)
    ) {
        throw new RuntimeException(
            'Invalid estimated price.'
        );
    }

    $db = get_db();

    // Insert listing into database

    $stmt = $db->prepare(
        'INSERT INTO listings (
            user_id,
            brand,
            model,
            year,
            fuel,
            transmission,
            power,
            mileage,
            asking_price,
            description,
            estimated_price,
            created_at
        ) VALUES (
            :user_id,
            :brand,
            :model,
            :year,
            :fuel,
            :transmission,
            :power,
            :mileage,
            :asking_price,
            :description,
            :estimated_price,
            :created_at
        )'
    );

    $stmt->execute([
        'user_id' => $user['id'],
        'brand' => $car['brand'],
        'model' => $car['model'],
        'year' => $car['year'],
        'fuel' => $car['fuel'],
        'transmission' => $car['transmission'],
        'power' => $car['power'],
        'mileage' => $car['mileage'],
        'asking_price' => $askingPrice,
        'description' => $description,
        'estimated_price' => round($estimatedPrice, 2),
        'created_at' => gmdate('Y-m-d H:i:s')
    ]);

    $listingId = (int) $db->lastInsertId();

    json_response(
        listing_response(find_listing($listingId)),
        201
    );
}


// Get all marketplace listings

function get_listings(): never
{
    $db = get_db();

    $stmt = $db->query(
        'SELECT *
         FROM listings
         ORDER BY created_at DESC, id DESC'
    );

    $listings = $stmt->fetchAll();

    json_response(
        array_map('listing_response', $listings)
    );
}


// Get authenticated user listings

function get_my_listings(): never
{
    $user = require_auth();

    $db = get_db();

    $stmt = $db->prepare(
        'SELECT *
         FROM listings
         WHERE user_id = :user_id
         ORDER BY created_at DESC, id DESC'
    );

    $stmt->execute([
        'user_id' => $user['id']
    ]);

    $listings = $stmt->fetchAll();

    json_response(
        array_map('listing_response', $listings)
    );
}


// Get marketplace listing details

function get_listing(int $listingId): never
{
    $listing = find_listing($listingId);

    $db = get_db();

    // Retrieve seller email

    $stmt = $db->prepare(
        'SELECT email FROM users WHERE id = :id'
    );

    $stmt->execute([
        'id' => $listing['user_id']
    ]);

    $seller = $stmt->fetch();

    if ($seller === false) {
        json_response([
            'detail' => 'Seller not found.'
        ], 404);
    }

    $response = listing_response($listing);

    $response['seller_email'] = $seller['email'];

    json_response($response);
}


// Update marketplace listing

function update_listing(int $listingId): never
{
    $user = require_auth();

    require_csrf();

    $listing = find_listing($listingId);

    require_listing_owner($listing, $user);

    $data = read_json();

    try {

        // Only asking price and description can be modified

        $allowedFields = [
            'asking_price',
            'description'
        ];

        if (array_diff(array_keys($data), $allowedFields)) {
            throw new InvalidArgumentException(
                'Only asking price and description can be updated.'
            );
        }

        $askingPrice = validate_asking_price(
            $data['asking_price'] ?? null
        );

        $description = array_key_exists('description', $data)
            ? validate_description($data['description'])
            : $listing['description'];

    } catch (InvalidArgumentException $error) {

        json_response([
            'detail' => $error->getMessage()
        ], 422);
    }

    $db = get_db();

    $stmt = $db->prepare(
        'UPDATE listings
         SET asking_price = :asking_price,
             description = :description
         WHERE id = :id
         AND user_id = :user_id'
    );

    $stmt->execute([
        'asking_price' => $askingPrice,
        'description' => $description,
        'id' => $listingId,
        'user_id' => $user['id']
    ]);

    json_response(
        listing_response(find_listing($listingId))
    );
}


// Delete listing image versions

function delete_listing_images(?string $imageUrl): void
{
    if ($imageUrl === null || $imageUrl === '') {
        return;
    }

    // Only delete generated WebP filenames

    if (
        preg_match(
            '~\A/uploads/([a-f0-9]{32})\.webp\z~',
            $imageUrl,
            $matches
        ) !== 1
    ) {
        return;
    }

    $uploadDir = __DIR__ . '/../public/uploads';

    $files = [
        $uploadDir . '/' . $matches[1] . '.webp',
        $uploadDir . '/' . $matches[1] . '_thumb.webp'
    ];

    foreach ($files as $file) {

        if (is_file($file) && !unlink($file)) {
            error_log(
                'Unable to delete listing image: ' . $file
            );
        }
    }
}


// Delete marketplace listing

function delete_listing(int $listingId): never
{
    $user = require_auth();

    require_csrf();

    $listing = find_listing($listingId);

    require_listing_owner($listing, $user);

    $db = get_db();

    $stmt = $db->prepare(
        'DELETE FROM listings
         WHERE id = :id
         AND user_id = :user_id'
    );

    $stmt->execute([
        'id' => $listingId,
        'user_id' => $user['id']
    ]);

    if ($stmt->rowCount() === 0) {
        json_response([
            'detail' => 'Listing not found.'
        ], 404);
    }

    // Delete associated image versions

    delete_listing_images($listing['image_url']);

    json_response([
        'message' => 'Listing deleted successfully.'
    ]);
}