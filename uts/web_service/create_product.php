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

$name = isset($input['name']) ? trim($input['name']) : '';
$description = isset($input['description']) ? trim($input['description']) : '';
$stock = isset($input['stock']) && $input['stock'] !== '' ? (int) $input['stock'] : 0;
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

if ($name === '' || $sellingPrice === null || $purchasePrice === null || $kategori === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field name, sellingPrice, purchasePrice, dan kategori wajib diisi"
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

$inTransaction = false;

try {
    if ($hasBase64) {
        $conn->begin_transaction();
        $inTransaction = true;
        $urlType = 'local';
    } else {
        // Jika urlType 'local' tapi tidak ada base_64 maupun imageUrl, fallback ke 'external'
        if ($urlType === 'local' && $imageUrl === '') {
            $urlType = 'external';
        }
        $imageUrl = ImagePathResolver::normalizeToDbPath($imageUrl, $urlType);
    }

    $stmt = $conn->prepare(
        "INSERT INTO products (name, description, stock, sellingPrice, purchasePrice, imageUrl, urlType, kategori, isDeleted)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)"
    );
    $stmt->bind_param(
        "ssiiissi",
        $name,
        $description,
        $stock,
        $sellingPrice,
        $purchasePrice,
        $imageUrl,
        $urlType,
        $kategori
    );

    if ($stmt->execute()) {
        $newId = (int) $conn->insert_id;
        $stmt->close();

        if ($hasBase64) {
            $saveResult = ImagePathResolver::saveBase64Image($rawBase64, 'product', $newId);
            if (isset($saveResult['error'])) {
                $conn->rollback();
                $inTransaction = false;
                http_response_code($saveResult['status'] ?? 400);
                echo json_encode([
                    "result" => "error",
                    "message" => $saveResult['error']
                ]);
                exit();
            }

            $imageUrl = $saveResult['db_path'];
            $updateImgStmt = $conn->prepare("UPDATE products SET imageUrl = ?, urlType = 'local' WHERE id = ?");
            $updateImgStmt->bind_param("si", $imageUrl, $newId);
            $updateImgStmt->execute();
            $updateImgStmt->close();

            $conn->commit();
            $inTransaction = false;
        }

        $arr = [
            "result" => "success",
            "message" => "Produk berhasil disimpan",
            "id" => $newId,
            "imageUrl" => ImagePathResolver::resolveProductUrl($imageUrl, $urlType, $newId),
            "urlType" => $urlType
        ];
    } else {
        $stmt->close();
        if ($inTransaction) {
            $conn->rollback();
            $inTransaction = false;
        }
        $arr = [
            "result" => "error",
            "message" => "Gagal simpan data"
        ];
    }

    echo json_encode($arr);
} catch (mysqli_sql_exception $e) {
    if ($inTransaction) {
        $conn->rollback();
    }
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal simpan data: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
