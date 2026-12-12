<?php

declare(strict_types=1);

require_once __DIR__ . '/listings.php';


// Image configuration

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_PIXELS = 25000000;
const UPLOAD_DIR = __DIR__ . '/../public/uploads';


// Correct JPEG EXIF orientation

function correct_image_orientation(
    GdImage $image,
    string $path
): GdImage {

    $exif = @exif_read_data($path);

    $orientation = (int) ($exif['Orientation'] ?? 1);

    // Flip image when required

    if (in_array($orientation, [2, 5, 7], true)) {
        imageflip($image, IMG_FLIP_HORIZONTAL);
    }

    if ($orientation === 4) {
        imageflip($image, IMG_FLIP_VERTICAL);
    }

    // Determine rotation angle

    $angle = match ($orientation) {
        3 => 180,
        5, 8 => 90,
        6, 7 => -90,
        default => 0
    };

    if ($angle === 0) {
        return $image;
    }

    $rotated = imagerotate($image, $angle, 0);

    if ($rotated === false) {
        throw new RuntimeException(
            'Unable to correct image orientation.'
        );
    }

    return $rotated;
}


// Resize image while preserving aspect ratio

function resize_listing_image(
    GdImage $image,
    int $maxWidth,
    int $maxHeight
): GdImage {

    $width = imagesx($image);
    $height = imagesy($image);

    // Prevent image upscaling

    $scale = min(
        $maxWidth / $width,
        $maxHeight / $height,
        1
    );

    $newWidth = max(1, (int) round($width * $scale));
    $newHeight = max(1, (int) round($height * $scale));

    $resized = imagecreatetruecolor(
        $newWidth,
        $newHeight
    );

    if ($resized === false) {
        throw new RuntimeException(
            'Unable to create resized image.'
        );
    }

    // Use a white background for transparent images

    $background = imagecolorallocate(
        $resized,
        255,
        255,
        255
    );

    imagefill($resized, 0, 0, $background);

    $success = imagecopyresampled(
        $resized,
        $image,
        0,
        0,
        0,
        0,
        $newWidth,
        $newHeight,
        $width,
        $height
    );

    if (!$success) {
        throw new RuntimeException(
            'Unable to resize image.'
        );
    }

    return $resized;
}


// Save optimized WebP image

function save_webp_image(
    GdImage $image,
    string $path,
    int $quality
): void {

    $success = imagewebp(
        $image,
        $path,
        $quality
    );

    clearstatcache(true, $path);

    if (
        !$success
        || !is_file($path)
        || filesize($path) === 0
    ) {
        throw new RuntimeException(
            'Unable to save WebP image.'
        );
    }
}


// Upload marketplace listing image

function upload_listing_image(int $listingId): never
{
    $user = require_auth();

    require_csrf();

    $listing = find_listing($listingId);

    require_listing_owner($listing, $user);

    // Validate uploaded file

    $file = $_FILES['image'] ?? null;

    if (
        !is_array($file)
        || !isset($file['error'])
        || !is_int($file['error'])
    ) {
        json_response([
            'detail' => 'No image was uploaded.'
        ], 400);
    }

    if (in_array($file['error'], [
        UPLOAD_ERR_INI_SIZE,
        UPLOAD_ERR_FORM_SIZE
    ], true)) {
        json_response([
            'detail' => 'Image must not exceed 5 MB.'
        ], 413);
    }

    if (
        $file['error'] !== UPLOAD_ERR_OK
        || !isset($file['tmp_name'])
        || !is_string($file['tmp_name'])
        || !is_uploaded_file($file['tmp_name'])
    ) {
        json_response([
            'detail' => 'Unable to upload image.'
        ], 400);
    }

    $path = $file['tmp_name'];

    $size = filesize($path);

    if ($size === false || $size === 0) {
        json_response([
            'detail' => 'Invalid or empty image.'
        ], 400);
    }

    if ($size > MAX_IMAGE_SIZE) {
        json_response([
            'detail' => 'Image must not exceed 5 MB.'
        ], 413);
    }

    // Validate actual image format and resolution

    $imageInfo = @getimagesize($path);

    if ($imageInfo === false) {
        json_response([
            'detail' => 'Invalid or corrupted image.'
        ], 400);
    }

    $width = $imageInfo[0];
    $height = $imageInfo[1];
    $type = $imageInfo[2];

    if (!in_array($type, [
        IMAGETYPE_JPEG,
        IMAGETYPE_PNG,
        IMAGETYPE_WEBP
    ], true)) {

        json_response([
            'detail' =>
                'Only JPEG, PNG and WebP images are supported.'
        ], 415);
    }

    if ($width * $height > MAX_IMAGE_PIXELS) {
        json_response([
            'detail' => 'Image resolution is too large.'
        ], 413);
    }

    // Decode uploaded image

    $image = match ($type) {
        IMAGETYPE_JPEG => @imagecreatefromjpeg($path),
        IMAGETYPE_PNG => @imagecreatefrompng($path),
        IMAGETYPE_WEBP => @imagecreatefromwebp($path)
    };

    if ($image === false) {
        json_response([
            'detail' => 'Invalid or corrupted image.'
        ], 400);
    }

    // Correct JPEG orientation

    if ($type === IMAGETYPE_JPEG) {
        $image = correct_image_orientation(
            $image,
            $path
        );
    }

    // Generate both image versions

    $mainImage = resize_listing_image(
        $image,
        1600,
        1200
    );

    $thumbnail = resize_listing_image(
        $image,
        800,
        800
    );

    unset($image);

    // Verify upload directory

    if (
        !is_dir(UPLOAD_DIR)
        || !is_writable(UPLOAD_DIR)
    ) {
        throw new RuntimeException(
            'Upload directory is not available.'
        );
    }

    // Generate unique filenames

    $filename = bin2hex(random_bytes(16));

    $imagePath =
        UPLOAD_DIR . '/' . $filename . '.webp';

    $thumbnailPath =
        UPLOAD_DIR . '/' . $filename . '_thumb.webp';

    $imageUrl = '/uploads/' . $filename . '.webp';

    $oldImageUrl = $listing['image_url'];

    $db = get_db();

    try {

        // Save optimized images

        save_webp_image(
            $mainImage,
            $imagePath,
            80
        );

        save_webp_image(
            $thumbnail,
            $thumbnailPath,
            75
        );

        // Update listing image URL

        $stmt = $db->prepare(
            'UPDATE listings
             SET image_url = :image_url
             WHERE id = :id
             AND user_id = :user_id'
        );

        $stmt->execute([
            'image_url' => $imageUrl,
            'id' => $listingId,
            'user_id' => $user['id']
        ]);

        if ($stmt->rowCount() === 0) {
            throw new RuntimeException(
                'Unable to update listing image.'
            );
        }

    } catch (Throwable $error) {

        // Remove new images if saving fails

        delete_listing_images($imageUrl);

        throw $error;
    }

    // Remove previous image versions after successful update

    delete_listing_images($oldImageUrl);

    json_response(
        listing_response(find_listing($listingId))
    );
}