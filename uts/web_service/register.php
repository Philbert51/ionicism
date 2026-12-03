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
$profilePicture = isset($input['profile_picture']) ? trim((string) $input['profile_picture']) : '';
$urlType = isset($input['url_type']) && trim((string) $input['url_type']) !== ''
    ? trim((string) $input['url_type'])
    : 'external';

if ($username === '' || $password === '') {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field username dan password wajib diisi"
    ]);
    exit();
}

if (strlen($username) < 3 || strlen($username) > 100) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Username harus terdiri dari 3 sampai 100 karakter"
    ]);
    exit();
}

if (strlen($password) < 6) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Password minimal terdiri dari 6 karakter"
    ]);
    exit();
}

if (!in_array($urlType, ['local', 'external'], true)) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "url_type harus bernilai 'local' atau 'external'"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    // Cek apakah username sudah terdaftar
    $checkStmt = $conn->prepare("SELECT id FROM users WHERE username = ? LIMIT 1");
    $checkStmt->bind_param("s", $username);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();

    if ($checkResult->num_rows > 0) {
        $checkStmt->close();
        http_response_code(409);
        echo json_encode([
            "result" => "error",
            "message" => "Username sudah digunakan"
        ]);
        exit();
    }
    $checkStmt->close();

    // Hash password dengan algoritma default PHP (bcrypt)
    $hashedPassword = password_hash($password, PASSWORD_DEFAULT);

    $profilePicture = ImagePathResolver::normalizeToDbPath($profilePicture, $urlType);

    $stmt = $conn->prepare(
        "INSERT INTO users (username, password, profile_picture, url_type)
         VALUES (?, ?, ?, ?)"
    );
    $stmt->bind_param("ssss", $username, $hashedPassword, $profilePicture, $urlType);
    $stmt->execute();
    $newUserId = $conn->insert_id;
    $stmt->close();

    echo json_encode([
        "result" => "success",
        "message" => "Registrasi berhasil",
        "data" => [
            "id" => (int) $newUserId,
            "username" => $username,
            "profile_picture" => ImagePathResolver::resolveProfileUrl($profilePicture, $urlType, (int) $newUserId),
            "url_type" => $urlType
        ]
    ]);
} catch (mysqli_sql_exception $e) {
    if ($e->getCode() === 1062) {
        http_response_code(409);
        echo json_encode([
            "result" => "error",
            "message" => "Username sudah digunakan"
        ]);
    } else {
        http_response_code(500);
        echo json_encode([
            "result" => "error",
            "message" => "Gagal melakukan registrasi: " . $e->getMessage()
        ]);
    }
} finally {
    $db->close();
}
?>
