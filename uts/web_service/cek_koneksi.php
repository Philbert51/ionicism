<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";

$db = new Database();
$conn = $db->connect();

try {
    $conn->query("SELECT 1");
    echo json_encode([
        "result" => "success",
        "message" => "Berhasil"
    ]);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Koneksi gagal: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
