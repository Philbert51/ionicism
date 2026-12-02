<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: POST, DELETE, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";

// Mendukung id dari FormData / x-www-form-urlencoded ($_POST), JSON body, maupun query string ($_GET)
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$rawId = $input['id'] ?? ($_GET['id'] ?? null);
$id = filter_var($rawId, FILTER_VALIDATE_INT);

if ($id === false || $id <= 0) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field id wajib diisi dan berupa angka bulat positif"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    $stmt = $conn->prepare("DELETE FROM location WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();

    if ($stmt->affected_rows > 0) {
        echo json_encode([
            "result" => "success",
            "message" => "Lokasi berhasil dihapus"
        ]);
    } else {
        http_response_code(404);
        echo json_encode([
            "result" => "error",
            "message" => "Lokasi tidak ditemukan"
        ]);
    }

    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal menghapus lokasi: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
