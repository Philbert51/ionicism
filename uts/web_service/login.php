<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: POST, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";
require_once "image_helper.php";

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$username = isset($input['username']) ? trim((string) $input['username']) : '';
$password = isset($input['password']) ? (string) $input['password'] : '';

if ($username === '' || $password === '') {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field username dan password wajib diisi"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    $stmt = $conn->prepare(
        "SELECT id, username, password, profile_picture, url_type
         FROM users
         WHERE username = ?
         LIMIT 1"
    );
    $stmt->bind_param("s", $username);
    $stmt->execute();
    $result = $stmt->get_result();
    $user = $result->fetch_assoc();
    $stmt->close();

    if (!$user || !password_verify($password, $user['password'])) {
        http_response_code(401);
        echo json_encode([
            "result" => "error",
            "message" => "Username atau password salah"
        ]);
        exit();
    }

    echo json_encode([
        "result" => "success",
        "message" => "Login berhasil",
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
        "message" => "Gagal melakukan login: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
