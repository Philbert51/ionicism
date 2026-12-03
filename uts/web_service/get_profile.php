<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";
require_once "image_helper.php";

$rawUserId = $_GET['user_id'] ?? ($_GET['id'] ?? null);
$rawUsername = isset($_GET['username']) ? trim((string) $_GET['username']) : '';

$userId = null;
if ($rawUserId !== null && $rawUserId !== '') {
    $parsedId = filter_var($rawUserId, FILTER_VALIDATE_INT);
    if ($parsedId === false || $parsedId <= 0) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter user_id harus berupa angka bulat positif"
        ]);
        exit();
    }
    $userId = $parsedId;
}

if ($userId === null && $rawUsername === '') {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Parameter user_id (atau username) wajib diisi"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    if ($userId !== null) {
        $stmt = $conn->prepare(
            "SELECT id, username, profile_picture, url_type
             FROM users
             WHERE id = ?
             LIMIT 1"
        );
        $stmt->bind_param("i", $userId);
    } else {
        $stmt = $conn->prepare(
            "SELECT id, username, profile_picture, url_type
             FROM users
             WHERE username = ?
             LIMIT 1"
        );
        $stmt->bind_param("s", $rawUsername);
    }

    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$user) {
        http_response_code(404);
        echo json_encode([
            "result" => "error",
            "message" => "User tidak ditemukan"
        ]);
        exit();
    }

    echo json_encode([
        "result" => "success",
        "data" => [
            "id" => (int) $user['id'],
            "username" => $user['username'],
            "profile_picture" => ImagePathResolver::resolveProfileUrl($user['profile_picture'], $user['url_type'], (int) $user['id']),
            "url_type" => $user['url_type']
        ]
    ]);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengambil data profil: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
