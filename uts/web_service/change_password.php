<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: POST, PUT, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$rawUserId = $input['user_id'] ?? ($input['id'] ?? null);
$userId = filter_var($rawUserId, FILTER_VALIDATE_INT);
$oldPassword = isset($input['old_password']) ? (string) $input['old_password'] : '';
$newPassword = isset($input['new_password']) ? (string) $input['new_password'] : '';

if ($userId === false || $userId <= 0 || $oldPassword === '' || $newPassword === '') {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field user_id, old_password, dan new_password wajib diisi"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    $stmt = $conn->prepare("SELECT id, password FROM users WHERE id = ? LIMIT 1");
    $stmt->bind_param("i", $userId);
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

    if (!password_verify($oldPassword, $user['password'])) {
        http_response_code(401);
        echo json_encode([
            "result" => "error",
            "message" => "Password lama salah"
        ]);
        exit();
    }

    $hashedNewPassword = password_hash($newPassword, PASSWORD_DEFAULT);

    $updateStmt = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
    $updateStmt->bind_param("si", $hashedNewPassword, $userId);
    $updateStmt->execute();
    $updateStmt->close();

    echo json_encode([
        "result" => "success",
        "message" => "Password berhasil diubah"
    ]);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengubah password: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
