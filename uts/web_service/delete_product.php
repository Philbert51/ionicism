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

$id = null;
if (isset($input['id']) && $input['id'] !== '') {
    $id = (int) $input['id'];
} elseif (isset($_GET['id']) && $_GET['id'] !== '') {
    $id = (int) $_GET['id'];
}

if ($id === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field id wajib diisi"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    // Soft delete: tandai is_deleted = 1 agar data riwayat transaksi tetap utuh
    $stmt = $conn->prepare("UPDATE products SET is_deleted = 1 WHERE id = ? AND is_deleted = 0");
    $stmt->bind_param("i", $id);
    $stmt->execute();

    if ($stmt->affected_rows > 0) {
        $arr = [
            "result" => "success",
            "message" => "Produk berhasil dihapus"
        ];
    } else {
        http_response_code(404);
        $arr = [
            "result" => "error",
            "message" => "Produk tidak ditemukan atau sudah dihapus"
        ];
    }

    echo json_encode($arr);
    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal menghapus data: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
