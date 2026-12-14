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

/**
 * Mengubah input items (+ opsional quantities) menjadi map [product_id => total_quantity].
 * Mendukung format:
 * 1. Array of objects : [{"product_id": 1, "quantity": 5}, {"id": 4, "quantity": 2}]
 * 2. Array of IDs     : [1, 2, 3] atau [1, 1, 2] (+ opsional quantities: [5, 2, 1] / "5,2,1")
 * 3. String koma      : "1,2,3" atau "1, 2, 3" (+ opsional quantities: "5,2,1" / [5, 2, 1])
 * 4. JSON string      : '[{"product_id":1,"quantity":5}]' atau '[1,2,3]' (via $_POST / FormData)
 */
function parseItems($rawItems, $rawQuantities = null) {
    if ($rawItems === null || $rawItems === '' || $rawItems === []) {
        return ["error" => "Field items wajib diisi dan minimal berisi 1 produk"];
    }

    // Jika dikirim sebagai string JSON via $_POST / FormData, coba decode dulu
    if (is_string($rawItems)) {
        $trimmed = trim($rawItems);
        if ($trimmed === '') {
            return ["error" => "Field items wajib diisi dan minimal berisi 1 produk"];
        }

        if ($trimmed[0] === '[') {
            $decoded = json_decode($trimmed, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $rawItems = $decoded;
            } else {
                return ["error" => "Format JSON pada items tidak valid"];
            }
        } else {
            // Format dipisahkan koma, misalnya "1,2,3"
            $rawItems = array_map('trim', explode(',', $trimmed));
        }
    } elseif (is_int($rawItems) || is_float($rawItems)) {
        $rawItems = [$rawItems];
    }

    if (!is_array($rawItems) || count($rawItems) === 0) {
        return ["error" => "Field items wajib berupa array atau daftar ID yang dipisahkan koma"];
    }

    // Parse opsional quantities jika dikirim terpisah (array atau string koma seperti "5,2,1")
    $quantitiesList = null;
    if ($rawQuantities !== null && $rawQuantities !== '' && $rawQuantities !== []) {
        if (is_string($rawQuantities)) {
            $trimmedQty = trim($rawQuantities);
            if ($trimmedQty[0] === '[') {
                $decodedQty = json_decode($trimmedQty, true);
                if (json_last_error() === JSON_ERROR_NONE && is_array($decodedQty)) {
                    $quantitiesList = $decodedQty;
                } else {
                    return ["error" => "Format JSON pada quantities tidak valid"];
                }
            } else {
                $quantitiesList = array_map('trim', explode(',', $trimmedQty));
            }
        } elseif (is_array($rawQuantities)) {
            $quantitiesList = $rawQuantities;
        } elseif (is_int($rawQuantities)) {
            $quantitiesList = [$rawQuantities];
        } else {
            return ["error" => "Format quantities tidak valid"];
        }
    }

    // Map [product_id => quantity] agar duplikat product_id otomatis digabung
    $normalized = [];

    foreach (array_values($rawItems) as $index => $entry) {
        if (is_array($entry)) {
            // Format object: { "product_id": 1, "quantity": 5 } atau { "id": 1, "quantity": 5 }
            $rawProductId = $entry['product_id'] ?? ($entry['id'] ?? null);
            $rawQty = $entry['quantity'] ?? 1;

            $productId = filter_var($rawProductId, FILTER_VALIDATE_INT);
            $qty = filter_var($rawQty, FILTER_VALIDATE_INT);

            if ($productId === false || $productId <= 0) {
                return ["error" => "product_id pada items indeks ke-$index harus berupa angka bulat positif"];
            }
            if ($qty === false || $qty <= 0) {
                return ["error" => "quantity pada items indeks ke-$index harus berupa angka bulat positif"];
            }
        } else {
            // Format scalar ID (dari array [1, 2, 3] atau string "1,2,3")
            $productId = filter_var($entry, FILTER_VALIDATE_INT);
            if ($productId === false || $productId <= 0) {
                return ["error" => "ID produk '$entry' pada items tidak valid"];
            }

            if ($quantitiesList !== null) {
                if (count($quantitiesList) !== count($rawItems)) {
                    return ["error" => "Jumlah elemen quantities harus sama dengan jumlah elemen items"];
                }
                $qty = filter_var($quantitiesList[$index], FILTER_VALIDATE_INT);
                if ($qty === false || $qty <= 0) {
                    return ["error" => "Nilai quantity pada indeks ke-$index harus berupa angka bulat positif"];
                }
            } else {
                $qty = 1;
            }
        }

        if (!isset($normalized[$productId])) {
            $normalized[$productId] = 0;
        }
        $normalized[$productId] += $qty;
    }

    return ["items" => $normalized];
}

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$rawUserId = $input['user_id'] ?? null;
$userId = filter_var($rawUserId, FILTER_VALIDATE_INT);
if ($userId === false || $userId <= 0) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field user_id wajib diisi dan berupa angka bulat positif"
    ]);
    exit();
}

// Opsional: tanggal transaksi (jika kosong memakai waktu server database / NOW())
$tanggal = null;
if (isset($input['tanggal']) && trim((string) $input['tanggal']) !== '') {
    try {
        $dt = new DateTime(trim((string) $input['tanggal']));
        $tanggal = $dt->format('Y-m-d H:i:s');
    } catch (Exception $e) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Format tanggal tidak valid (gunakan YYYY-MM-DD HH:MM:SS atau ISO 8601)"
        ]);
        exit();
    }
}

// Opsional: status selesai transaksi (default: 0 sesuai DEFAULT 0 di tabel transactions)
$isCompleted = 0;
$hasIsCompleted = array_key_exists('is_completed', $input) || array_key_exists('isCompleted', $input);
if ($hasIsCompleted) {
    $rawCompleted = $input['is_completed'] ?? $input['isCompleted'];
    if ($rawCompleted !== null && $rawCompleted !== '') {
        if (is_bool($rawCompleted)) {
            $isCompleted = $rawCompleted ? 1 : 0;
        } elseif (is_int($rawCompleted) && ($rawCompleted === 0 || $rawCompleted === 1)) {
            $isCompleted = $rawCompleted;
        } else {
            $normalizedCompleted = strtolower(trim((string) $rawCompleted));
            if ($normalizedCompleted === '1' || $normalizedCompleted === 'true') {
                $isCompleted = 1;
            } elseif ($normalizedCompleted === '0' || $normalizedCompleted === 'false') {
                $isCompleted = 0;
            } else {
                http_response_code(400);
                echo json_encode([
                    "result" => "error",
                    "message" => "Field is_completed harus bernilai 0, 1, true, atau false"
                ]);
                exit();
            }
        }
    }
}

$parsed = parseItems($input['items'] ?? null, $input['quantities'] ?? null);
if (isset($parsed['error'])) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => $parsed['error']
    ]);
    exit();
}

$itemMap = $parsed['items'];

$db = new Database();
$conn = $db->connect();

$inTransaction = false;

try {
    $conn->begin_transaction();
    $inTransaction = true;

    // 1. Pastikan user_id ada
    $userStmt = $conn->prepare("SELECT id FROM users WHERE id = ?");
    $userStmt->bind_param("i", $userId);
    $userStmt->execute();
    $userResult = $userStmt->get_result();
    if ($userResult->num_rows === 0) {
        $userStmt->close();
        $conn->rollback();
        $inTransaction = false;
        http_response_code(404);
        echo json_encode([
            "result" => "error",
            "message" => "User dengan ID $userId tidak ditemukan"
        ]);
        exit();
    }
    $userStmt->close();

    // 2. Ambil data produk, kunci baris (FOR UPDATE), validasi stok, dan hitung subtotal & total
    $productStmt = $conn->prepare(
        "SELECT id, name, stock, purchasePrice, sellingPrice, isDeleted
         FROM products
         WHERE id = ?
         FOR UPDATE"
    );

    $resolvedItems = [];
    $totalTransaksi = 0;

    foreach ($itemMap as $productId => $quantity) {
        $productStmt->bind_param("i", $productId);
        $productStmt->execute();
        $productResult = $productStmt->get_result();
        $product = $productResult->fetch_assoc();

        if (!$product || (int) $product['isDeleted'] === 1) {
            $productStmt->close();
            $conn->rollback();
            $inTransaction = false;
            http_response_code(404);
            echo json_encode([
                "result" => "error",
                "message" => "Produk dengan ID $productId tidak ditemukan atau sudah dihapus"
            ]);
            exit();
        }

        $currentStock = (int) $product['stock'];
        if ($currentStock < $quantity) {
            $productStmt->close();
            $conn->rollback();
            $inTransaction = false;
            http_response_code(400);
            echo json_encode([
                "result" => "error",
                "message" => "Stok produk '{$product['name']}' tidak mencukupi (tersedia: $currentStock, diminta: $quantity)"
            ]);
            exit();
        }

        $purchasePrice = (int) $product['purchasePrice'];
        $sellingPrice = (int) $product['sellingPrice'];
        $subtotal = $sellingPrice * $quantity;
        $totalTransaksi += $subtotal;

        $resolvedItems[] = [
            "product_id" => $productId,
            "name" => $product['name'],
            "purchase_price" => $purchasePrice,
            "selling_price" => $sellingPrice,
            "quantity" => $quantity,
            "subtotal" => $subtotal
        ];
    }
    $productStmt->close();

    // 3. Simpan header transaksi
    if ($tanggal !== null) {
        $txStmt = $conn->prepare(
            "INSERT INTO transactions (user_id, tanggal, total_transaksi, is_completed) VALUES (?, ?, ?, ?)"
        );
        $txStmt->bind_param("isii", $userId, $tanggal, $totalTransaksi, $isCompleted);
    } else {
        $txStmt = $conn->prepare(
            "INSERT INTO transactions (user_id, tanggal, total_transaksi, is_completed) VALUES (?, NOW(), ?, ?)"
        );
        $txStmt->bind_param("iii", $userId, $totalTransaksi, $isCompleted);
    }
    $txStmt->execute();
    $transactionId = $conn->insert_id;
    $txStmt->close();

    // Ambil nilai tanggal final yang tersimpan di database
    if ($tanggal === null) {
        $dateStmt = $conn->prepare("SELECT tanggal FROM transactions WHERE id = ?");
        $dateStmt->bind_param("i", $transactionId);
        $dateStmt->execute();
        $dateRow = $dateStmt->get_result()->fetch_assoc();
        $tanggal = $dateRow['tanggal'];
        $dateStmt->close();
    }

    // 4. Simpan detail item ke transaction_products dan kurangi stok di products
    $tpStmt = $conn->prepare(
        "INSERT INTO transaction_products
            (transaction_id, product_id, purchase_price, selling_price, quantity, subtotal)
         VALUES (?, ?, ?, ?, ?, ?)"
    );
    $stockStmt = $conn->prepare("UPDATE products SET stock = stock - ? WHERE id = ?");

    foreach ($resolvedItems as $item) {
        $tpStmt->bind_param(
            "iiiiii",
            $transactionId,
            $item['product_id'],
            $item['purchase_price'],
            $item['selling_price'],
            $item['quantity'],
            $item['subtotal']
        );
        $tpStmt->execute();

        $stockStmt->bind_param("ii", $item['quantity'], $item['product_id']);
        $stockStmt->execute();
    }

    $tpStmt->close();
    $stockStmt->close();

    $conn->commit();
    $inTransaction = false;

    echo json_encode([
        "result" => "success",
        "message" => "Transaksi berhasil disimpan",
        "data" => [
            "id" => $transactionId,
            "user_id" => $userId,
            "tanggal" => $tanggal,
            "total_transaksi" => $totalTransaksi,
            "is_completed" => (bool) $isCompleted,
            "items" => $resolvedItems
        ]
    ]);
} catch (mysqli_sql_exception $e) {
    if ($inTransaction) {
        $conn->rollback();
    }
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal menyimpan transaksi: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
