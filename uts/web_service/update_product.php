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
require_once "image_helper.php";

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$id = isset($input['id']) && $input['id'] !== '' ? (int) $input['id'] : null;
$name = isset($input['name']) ? trim($input['name']) : '';
$description = isset($input['description']) ? trim($input['description']) : '';
$stock = isset($input['stock']) && $input['stock'] !== '' ? (int) $input['stock'] : null;
$selling_price = isset($input['selling_price']) && $input['selling_price'] !== '' ? (int) $input['selling_price'] : null;
$purchase_price = isset($input['purchase_price']) && $input['purchase_price'] !== '' ? (int) $input['purchase_price'] : null;
$image_url = isset($input['image_url']) ? trim($input['image_url']) : '';
$url_type = isset($input['url_type']) && $input['url_type'] !== '' ? trim($input['url_type']) : 'external';
$hasBase64 = array_key_exists('base_64', $input) && trim((string) $input['base_64']) !== '';
$rawBase64 = $hasBase64 ? (string) $input['base_64'] : null;
$category_id = isset($input['category_id']) && $input['category_id'] !== '' ? (int) $input['category_id'] : null;

if ($id === null || $name === '' || $stock === null || $selling_price === null || $purchase_price === null || $category_id === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field id, name, stock, selling_price, purchase_price, dan category_id wajib diisi"
    ]);
    exit();
}

if (!in_array($url_type, ['local', 'external'], true)) {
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
    // Pastikan produk ada dan belum dihapus
    $checkStmt = $conn->prepare("SELECT id FROM products WHERE id = ? AND is_deleted = 0");
    $checkStmt->bind_param("i", $id);
    $checkStmt->execute();
    $checkResult = $checkStmt->get_result();

    if ($checkResult->num_rows === 0) {
        http_response_code(404);
        echo json_encode([
            "result" => "error",
            "message" => "Produk tidak ditemukan"
        ]);
        $checkStmt->close();
        $db->close();
        exit();
    }
    $checkStmt->close();

    // Jika base_64 dikirim, simpan gambar ke simobile/assets/product/{id}.jpg
    if ($hasBase64) {
        $saveResult = ImagePathResolver::saveBase64Image($rawBase64, 'product', $id);
        if (isset($saveResult['error'])) {
            http_response_code($saveResult['status'] ?? 400);
            echo json_encode([
                "result" => "error",
                "message" => $saveResult['error']
            ]);
            exit();
        }
        $image_url = $saveResult['db_path'];
        $url_type = 'local';
    } else {
        $image_url = ImagePathResolver::normalizeToDbPath($image_url, $url_type);
    }

    $stmt = $conn->prepare(
        "UPDATE products
         SET name = ?, description = ?, stock = ?, selling_price = ?, purchase_price = ?,
             image_url = ?, url_type = ?, category_id = ?
         WHERE id = ? AND is_deleted = 0"
    );
    $stmt->bind_param(
        "ssiiissii",
        $name,
        $description,
        $stock,
        $selling_price,
        $purchase_price,
        $image_url,
        $url_type,
        $category_id,
        $id
    );

    if ($stmt->execute()) {
        $arr = [
            "result" => "success",
            "message" => "Produk berhasil diperbarui",
            "image_url" => ImagePathResolver::resolveProductUrl($image_url, $url_type, $id),
            "url_type" => $url_type
        ];
    } else {
        $arr = [
            "result" => "error",
            "message" => "Gagal memperbarui data"
        ];
    }

    echo json_encode($arr);
    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal memperbarui data: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
