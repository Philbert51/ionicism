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

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$name = isset($input['name']) ? trim($input['name']) : '';
$description = isset($input['description']) ? trim($input['description']) : '';
$stock = isset($input['stock']) && $input['stock'] !== '' ? (int) $input['stock'] : 0;
$selling_price = isset($input['selling_price']) && $input['selling_price'] !== '' ? (int) $input['selling_price'] : null;
$purchase_price = isset($input['purchase_price']) && $input['purchase_price'] !== '' ? (int) $input['purchase_price'] : null;
$image_url = isset($input['image_url']) ? trim($input['image_url']) : '';
$url_type = isset($input['url_type']) && $input['url_type'] !== '' ? trim($input['url_type']) : 'external';
$category_id = isset($input['category_id']) && $input['category_id'] !== '' ? (int) $input['category_id'] : null;

if ($name === '' || $selling_price === null || $purchase_price === null || $category_id === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field name, selling_price, purchase_price, dan category_id wajib diisi"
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
    $stmt = $conn->prepare(
        "INSERT INTO products (name, description, stock, selling_price, purchase_price, image_url, url_type, category_id, is_deleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
    );
    $stmt->bind_param(
        "ssiiissi",
        $name,
        $description,
        $stock,
        $selling_price,
        $purchase_price,
        $image_url,
        $url_type,
        $category_id
    );

    if ($stmt->execute()) {
        $arr = [
            "result" => "success",
            "message" => "Produk berhasil disimpan",
            "id" => $conn->insert_id
        ];
    } else {
        $arr = [
            "result" => "error",
            "message" => "Gagal simpan data"
        ];
    }

    echo json_encode($arr);
    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal simpan data: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
