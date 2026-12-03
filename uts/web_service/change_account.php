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

if ($userId === false || $userId <= 0) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field user_id wajib diisi dan berupa angka bulat positif"
    ]);
    exit();
}

$hasUsername = array_key_exists('username', $input);
$hasProfilePicture = array_key_exists('profile_picture', $input);
$hasUrlType = array_key_exists('url_type', $input);

if (!$hasUsername && !$hasProfilePicture && !$hasUrlType) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Minimal satu field (username, profile_picture, atau url_type) harus dikirim"
    ]);
    exit();
}

$newUsername = $hasUsername ? trim((string) $input['username']) : null;
$newProfilePicture = $hasProfilePicture ? trim((string) $input['profile_picture']) : null;
$newUrlType = $hasUrlType ? trim((string) $input['url_type']) : null;

if ($hasUsername) {
    if ($newUsername === '') {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Username tidak boleh kosong"
        ]);
        exit();
    }
    if (strlen($newUsername) < 3 || strlen($newUsername) > 100) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Username harus terdiri dari 3 sampai 100 karakter"
        ]);
        exit();
    }
}

if ($hasUrlType && !in_array($newUrlType, ['local', 'external'], true)) {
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
    // 1. Ambil data user saat ini
    $stmt = $conn->prepare(
        "SELECT id, username, profile_picture, url_type
         FROM users
         WHERE id = ?
         LIMIT 1"
    );
    $stmt->bind_param("i", $userId);
    $stmt->execute();
    $currentUser = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$currentUser) {
        http_response_code(404);
        echo json_encode([
            "result" => "error",
            "message" => "User tidak ditemukan"
        ]);
        exit();
    }

    // Gabungkan field yang dikirim dengan data lama (mendukung partial update)
    $finalUsername = $hasUsername ? $newUsername : $currentUser['username'];
    $finalProfilePicture = $hasProfilePicture ? $newProfilePicture : ($currentUser['profile_picture'] ?? '');
    $finalUrlType = $hasUrlType ? $newUrlType : $currentUser['url_type'];

    // 2. Cek keunikan username jika username diubah
    if ($hasUsername && $finalUsername !== $currentUser['username']) {
        $checkStmt = $conn->prepare("SELECT id FROM users WHERE username = ? AND id != ? LIMIT 1");
        $checkStmt->bind_param("si", $finalUsername, $userId);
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
    }

    // 3. Simpan perubahan profil akun
    $updateStmt = $conn->prepare(
        "UPDATE users
         SET username = ?, profile_picture = ?, url_type = ?
         WHERE id = ?"
    );
    $updateStmt->bind_param("sssi", $finalUsername, $finalProfilePicture, $finalUrlType, $userId);
    $updateStmt->execute();
    $updateStmt->close();

    echo json_encode([
        "result" => "success",
        "message" => "Profil akun berhasil diperbarui",
        "data" => [
            "id" => (int) $userId,
            "username" => $finalUsername,
            "profile_picture" => $finalProfilePicture,
            "url_type" => $finalUrlType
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
            "message" => "Gagal memperbarui profil akun: " . $e->getMessage()
        ]);
    }
} finally {
    $db->close();
}
?>
