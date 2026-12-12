<?php

declare(strict_types=1);

require_once __DIR__ . '/http.php';


// Validate vehicle input

function validate_car_input(
    array $data,
    bool $includeMileage = true
): array {

    $brand = $data['brand'] ?? null;
    $model = $data['model'] ?? null;
    $year = $data['year'] ?? null;
    $fuel = $data['fuel'] ?? null;
    $transmission = $data['transmission'] ?? null;
    $power = $data['power'] ?? null;

    if (!is_string($brand) || trim($brand) === '') {
        throw new InvalidArgumentException('Invalid brand.');
    }

    if (!is_string($model) || trim($model) === '') {
        throw new InvalidArgumentException('Invalid model.');
    }

    if (!is_int($year) || $year < 1967 || $year > 2026) {
        throw new InvalidArgumentException(
            'Year must be between 1967 and 2026.'
        );
    }

    if (!in_array(
        $fuel,
        ['Diesel', 'Electric', 'Gasoline', 'Hybrid'],
        true
    )) {
        throw new InvalidArgumentException('Invalid fuel type.');
    }

    if (!in_array(
        $transmission,
        ['Automatic', 'Manual'],
        true
    )) {
        throw new InvalidArgumentException(
            'Invalid transmission type.'
        );
    }

    if (
        (!is_int($power) && !is_float($power))
        || !is_finite((float) $power)
        || $power <= 5
        || $power > 1050
    ) {
        throw new InvalidArgumentException('Invalid power.');
    }

    $car = [
        'brand' => $brand,
        'model' => $model,
        'year' => $year,
        'fuel' => $fuel,
        'transmission' => $transmission,
        'power' => $power
    ];

    if ($includeMileage) {

        $mileage = $data['mileage'] ?? null;

        if (
            (!is_int($mileage) && !is_float($mileage))
            || !is_finite((float) $mileage)
            || $mileage < 0
            || $mileage > 1000000
        ) {
            throw new InvalidArgumentException('Invalid mileage.');
        }

        $car['mileage'] = $mileage;
    }

    return $car;
}


// Execute Python machine learning script

function run_prediction(array $car, string $mode): array
{
    $python = PHP_OS_FAMILY === 'Windows'
        ? __DIR__ . '/.venv/Scripts/python.exe'
        : __DIR__ . '/.venv/bin/python';

    $script = __DIR__ . '/ml/predict.py';

    if (!is_file($python) || !is_file($script)) {
        throw new RuntimeException(
            'Python environment is not configured.'
        );
    }

    $command = [$python, $script, $mode];

    $outputFile = tmpfile();
    $errorFile = tmpfile();

    if ($outputFile === false || $errorFile === false) {

        if (is_resource($outputFile)) {
            fclose($outputFile);
        }

        if (is_resource($errorFile)) {
            fclose($errorFile);
        }

        throw new RuntimeException(
            'Unable to create temporary files.'
        );
    }

    $descriptors = [
        0 => ['pipe', 'r'],
        1 => $outputFile,
        2 => $errorFile
    ];

    $process = proc_open(
        $command,
        $descriptors,
        $pipes,
        __DIR__
    );

    if (!is_resource($process)) {
        fclose($outputFile);
        fclose($errorFile);

        throw new RuntimeException(
            'Unable to start Python process.'
        );
    }

    try {
        $payload = json_encode($car, JSON_THROW_ON_ERROR);

        if (fwrite($pipes[0], $payload) !== strlen($payload)) {
            throw new RuntimeException(
                'Unable to send prediction input.'
            );
        }

        fclose($pipes[0]);

        // Wait for inference with a timeout

        $deadline = microtime(true) + 20;

        do {
            $status = proc_get_status($process);

            if (!$status['running']) {
                break;
            }

            if (microtime(true) >= $deadline) {
                proc_terminate($process, 9);

                throw new RuntimeException(
                    'Prediction process timed out.'
                );
            }

            usleep(10000);

        } while (true);

        $exitCode = $status['exitcode'];

        rewind($outputFile);
        rewind($errorFile);

        $output = stream_get_contents($outputFile);
        $errors = stream_get_contents($errorFile, 4096);

    } finally {

        if (is_resource($pipes[0])) {
            fclose($pipes[0]);
        }

        proc_close($process);

        fclose($outputFile);
        fclose($errorFile);
    }

    if ($exitCode !== 0 && $exitCode !== 2) {
        error_log($errors);

        throw new RuntimeException(
            'Unable to execute prediction.'
        );
    }

    $result = json_decode(
        $output,
        true,
        512,
        JSON_THROW_ON_ERROR
    );

    if (!is_array($result)) {
        throw new RuntimeException(
            'Invalid prediction response.'
        );
    }

    if ($exitCode === 2) {
        throw new InvalidArgumentException(
            $result['detail'] ?? 'Invalid vehicle data.'
        );
    }

    return $result;
}


// Predict vehicle market price

function predict_vehicle(): never
{
    try {
        $car = validate_car_input(read_json());

        $result = run_prediction($car, 'predict');

        json_response($result);

    } catch (InvalidArgumentException $error) {

        json_response([
            'detail' => $error->getMessage()
        ], 422);
    }
}


// Generate mileage insights

function mileage_insights(): never
{
    try {
        $car = validate_car_input(read_json(), false);

        $result = run_prediction($car, 'mileage');

        json_response($result);

    } catch (InvalidArgumentException $error) {

        json_response([
            'detail' => $error->getMessage()
        ], 422);
    }
}