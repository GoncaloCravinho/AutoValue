<?php

declare(strict_types=1);

require_once __DIR__ . '/http.php';


// Format public user data

function user_response(array $user): array
{
    return [
        'id' => (int) $user['id'],
        'name' => $user['name'],
        'email' => $user['email'],
        'created_at' => str_replace(
            ' ',
            'T',
            $user['created_at']
        )
    ];
}


// Validate user name

function validate_name(mixed $value): string
{
    if (!is_string($value)) {
        json_response([
            'detail' => 'Invalid name.'
        ], 422);
    }

    $name = preg_replace('/^\s+|\s+$/u', '', $value);

    if (
        $name === null
        || preg_match('/\A.{2,100}\z/us', $name) !== 1
    ) {
        json_response([
            'detail' => 'Name must contain between 2 and 100 characters.'
        ], 422);
    }

    return $name;
}


// Validate email

function validate_email(mixed $value): string
{
    if (!is_string($value)) {
        json_response([
            'detail' => 'Invalid email address.'
        ], 422);
    }

    $email = strtolower(trim($value));

    if (
        strlen($email) > 255
        || !filter_var($email, FILTER_VALIDATE_EMAIL)
    ) {
        json_response([
            'detail' => 'Invalid email address.'
        ], 422);
    }

    return $email;
}


// Register user

function register_user(): never
{
    require_csrf();

    $data = read_json();

    $name = validate_name($data['name'] ?? null);
    $email = validate_email($data['email'] ?? null);
    $password = $data['password'] ?? null;

    if (
        !is_string($password)
        || preg_match('/\A.{8,128}\z/us', $password) !== 1
    ) {
        json_response([
            'detail' => 'Password must contain between 8 and 128 characters.'
        ], 422);
    }

    $db = get_db();

    // Check whether email already exists

    $stmt = $db->prepare(
        'SELECT id FROM users
         WHERE LOWER(email) = :email'
    );

    $stmt->execute(['email' => $email]);

    if ($stmt->fetch() !== false) {
        json_response([
            'detail' => 'Email already registered.'
        ], 409);
    }

    // Create user

    $createdAt = gmdate('Y-m-d H:i:s');

    $stmt = $db->prepare(
        'INSERT INTO users (
            name,
            email,
            password_hash,
            created_at
         ) VALUES (
            :name,
            :email,
            :password_hash,
            :created_at
         )
         ON CONFLICT(email) DO NOTHING'
    );

    $stmt->execute([
        'name' => $name,
        'email' => $email,
        'password_hash' => hash_password($password),
        'created_at' => $createdAt
    ]);

    if ($stmt->rowCount() === 0) {
        json_response([
            'detail' => 'Email already registered.'
        ], 409);
    }

    json_response(user_response([
        'id' => $db->lastInsertId(),
        'name' => $name,
        'email' => $email,
        'created_at' => $createdAt
    ]), 201);
}


// Login user

function login_user(): never
{
    require_csrf();

    $data = read_json();

    $email = validate_email($data['email'] ?? null);
    $password = $data['password'] ?? null;

    if (!is_string($password)) {
        json_response([
            'detail' => 'Invalid password.'
        ], 422);
    }

    $db = get_db();

    $stmt = $db->prepare(
        'SELECT id, name, email, password_hash, created_at
         FROM users
         WHERE LOWER(email) = :email'
    );

    $stmt->execute(['email' => $email]);

    $user = $stmt->fetch();

    if (
        $user === false
        || !verify_password($password, $user['password_hash'])
    ) {
        json_response([
            'detail' => 'Invalid email or password.'
        ], 401);
    }

    create_authenticated_session((int) $user['id']);

    json_response([
        'user' => user_response($user),
        'csrf_token' => get_csrf_token()
    ]);
}


// Logout user

function logout_user(): never
{
    require_auth();
    require_csrf();

    destroy_session();

    json_response([
        'message' => 'Logged out successfully.'
    ]);
}


// Get authenticated user profile

function get_my_profile(): never
{
    $user = require_auth();

    json_response(user_response($user));
}


// Update authenticated user profile

function update_profile(): never
{
    $user = require_auth();

    require_csrf();

    $data = read_json();

    $name = validate_name($data['name'] ?? null);
    $email = validate_email($data['email'] ?? null);

    $db = get_db();

    // Update profile only if email is available

    $stmt = $db->prepare(
        'UPDATE users
         SET name = :name, email = :email
         WHERE id = :id
         AND NOT EXISTS (
             SELECT 1 FROM users
             WHERE LOWER(email) = :existing_email
             AND id != :current_id
         )'
    );

    $stmt->execute([
        'name' => $name,
        'email' => $email,
        'id' => $user['id'],
        'existing_email' => $email,
        'current_id' => $user['id']
    ]);

    if ($stmt->rowCount() === 0) {
        json_response([
            'detail' => 'Email is already in use.'
        ], 409);
    }

    json_response(user_response(require_auth()));
}