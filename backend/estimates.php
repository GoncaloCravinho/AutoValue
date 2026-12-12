<?php

declare(strict_types=1);

require_once __DIR__ . '/prediction.php';


// Save vehicle estimate

function save_estimate(): never
{
    $user = require_auth();

    require_csrf();

    try {

        // Validate vehicle data

        $car = validate_car_input(read_json());

        // Calculate vehicle price on the server

        $prediction = run_prediction($car, 'predict');

    } catch (InvalidArgumentException $error) {

        json_response([
            'detail' => $error->getMessage()
        ], 422);
    }

    $estimatedPrice = $prediction['estimated_price'] ?? null;

    // Validate prediction result

    if (
        (!is_int($estimatedPrice) && !is_float($estimatedPrice))
        || !is_finite((float) $estimatedPrice)
        || $estimatedPrice < 0
    ) {
        throw new RuntimeException('Invalid estimated price.');
    }

    $db = get_db();

    // Save estimate

    $stmt = $db->prepare(
        'INSERT INTO estimates (
            user_id,
            brand,
            model,
            year,
            fuel,
            transmission,
            power,
            mileage,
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
        'estimated_price' => round($estimatedPrice, 2),
        'created_at' => gmdate('Y-m-d H:i:s')
    ]);

    json_response([
        'id' => (int) $db->lastInsertId(),
        'message' => 'Estimate saved successfully.'
    ], 201);
}


// Get authenticated user estimates

function get_my_estimates(): never
{
    $user = require_auth();

    $db = get_db();

    $stmt = $db->prepare(
        'SELECT
            id,
            brand,
            model,
            year,
            fuel,
            transmission,
            power,
            mileage,
            estimated_price,
            created_at
         FROM estimates
         WHERE user_id = :user_id
         ORDER BY created_at DESC, id DESC'
    );

    $stmt->execute([
        'user_id' => $user['id']
    ]);

    $estimates = $stmt->fetchAll();

    // Normalize response data types

    foreach ($estimates as &$estimate) {

        $estimate['id'] = (int) $estimate['id'];
        $estimate['year'] = (int) $estimate['year'];
        $estimate['power'] = (float) $estimate['power'];
        $estimate['mileage'] = (float) $estimate['mileage'];

        $estimate['estimated_price'] =
            (float) $estimate['estimated_price'];

        $estimate['created_at'] = str_replace(
            ' ',
            'T',
            $estimate['created_at']
        );
    }

    unset($estimate);

    json_response($estimates);
}