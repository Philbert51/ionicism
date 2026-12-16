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
$rawSellingPrice = $input['sellingPrice'] ?? ($input['selling_price'] ?? null);
$rawPurchasePrice = $input['purchasePrice'] ?? ($input['purchase_price'] ?? null);
$rawImageUrl = $input['imageUrl'] ?? ($input['image_url'] ?? '');
$rawUrlType = $input['urlType'] ?? ($input['url_type'] ?? 'external');
$rawKategori = $input['kategori'] ?? ($input['category_id'] ?? null);

$sellingPrice = ($rawSellingPrice !== null && $rawSellingPrice !== '') ? (int) $rawSellingPrice : null;
$purchasePrice = ($rawPurchasePrice !== null && $rawPurchasePrice !== '') ? (int) $rawPurchasePrice : null;
$imageUrl = trim((string) $rawImageUrl);
$urlType = trim((string) $rawUrlType) !== '' ? trim((string) $rawUrlType) : 'external';
$hasBase64 = array_key_exists('base_64', $input) && trim((string) $input['base_64']) !== '';
$rawBase64 = $hasBase64 ? (string) $input['base_64'] : null;
$kategori = ($rawKategori !== null && $rawKategori !== '') ? (int) $rawKategori : null;

if ($id === null || $name === '' || $stock === null || $sellingPrice === null || $purchasePrice === null || $kategori === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field id, name, stock, sellingPrice, purchasePrice, dan kategori wajib diisi"
    ]);
    exit();
}

if (!in_array($urlType, ['local', 'external'], true)) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "urlType harus bernilai 'local' atau 'external'"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    // Pastikan produk ada dan belum dihapus
    $checkStmt = $conn->prepare("SELECT id FROM products WHERE id = ? AND isDeleted = 0");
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
        $imageUrl = $saveResult['db_path'];
        $urlType = 'local';
    } else {
        if ($urlType === 'local') {
            $isExistingLocalPath = ($imageUrl !== '') && (
                !preg_match('#^https?://#i', $imageUrl) ||
                preg_match('#^https?://[^/]+/simobile/assets/product/#i', $imageUrl)
            );

            if (!$isExistingLocalPath) {
                // Fallback ke external jika tidak ada base_64 maupun path lokal produk yang valid
                $urlType = 'external';
            } else {
                $imageUrl = ImagePathResolver::normalizeToDbPath($imageUrl, 'local');
            }
        }
    }

    $stmt = $conn->prepare(
        "UPDATE products
         SET name = ?, description = ?, stock = ?, sellingPrice = ?, purchasePrice = ?,
             imageUrl = ?, urlType = ?, kategori = ?
         WHERE id = ? AND isDeleted = 0"
    );
    $stmt->bind_param(
        "ssiiissii",
        $name,
        $description,
        $stock,
        $sellingPrice,
        $purchasePrice,
        $imageUrl,
        $urlType,
        $kategori,
        $id
    );

    if ($stmt->execute()) {
        $arr = [
            "result" => "success",
            "message" => "Produk berhasil diperbarui",
            "imageUrl" => ImagePathResolver::resolveProductUrl($imageUrl, $urlType, $id),
            "urlType" => $urlType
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
