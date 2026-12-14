<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Headers: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Content-Type: application/json; charset=UTF-8");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once "connection.php";
require_once "image_helper.php";

function isValidDate($dateStr) {
    $dt = DateTime::createFromFormat('Y-m-d', $dateStr);
    return $dt && $dt->format('Y-m-d') === $dateStr;
}

// Kumpulkan dan validasi filter opsional dari query string ($_GET)
$conditions = [];
$params = [];
$types = "";

if (isset($_GET['id']) && $_GET['id'] !== '') {
    $id = filter_var($_GET['id'], FILTER_VALIDATE_INT);
    if ($id === false || $id <= 0) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter id harus berupa angka bulat positif"
        ]);
        exit();
    }
    $conditions[] = "t.id = ?";
    $types .= "i";
    $params[] = $id;
}

if (isset($_GET['user_id']) && $_GET['user_id'] !== '') {
    $userId = filter_var($_GET['user_id'], FILTER_VALIDATE_INT);
    if ($userId === false || $userId <= 0) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter user_id harus berupa angka bulat positif"
        ]);
        exit();
    }
    $conditions[] = "t.user_id = ?";
    $types .= "i";
    $params[] = $userId;
}

if (isset($_GET['today']) && ($_GET['today'] == '1' || strtolower((string) $_GET['today']) === 'true')) {
    $conditions[] = "DATE(t.tanggal) = CURDATE()";
}

if (isset($_GET['date']) && trim($_GET['date']) !== '') {
    $date = trim($_GET['date']);
    if (!isValidDate($date)) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter date harus berformat YYYY-MM-DD"
        ]);
        exit();
    }
    $conditions[] = "DATE(t.tanggal) = ?";
    $types .= "s";
    $params[] = $date;
}

if (isset($_GET['month']) && $_GET['month'] !== '') {
    $month = filter_var($_GET['month'], FILTER_VALIDATE_INT);
    if ($month === false || $month < 1 || $month > 12) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter month harus berupa angka 1 sampai 12"
        ]);
        exit();
    }
    $conditions[] = "MONTH(t.tanggal) = ?";
    $types .= "i";
    $params[] = $month;
}

if (isset($_GET['year']) && $_GET['year'] !== '') {
    $year = filter_var($_GET['year'], FILTER_VALIDATE_INT);
    if ($year === false || $year < 1970 || $year > 2100) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter year harus berupa tahun valid (1970-2100)"
        ]);
        exit();
    }
    $conditions[] = "YEAR(t.tanggal) = ?";
    $types .= "i";
    $params[] = $year;
}

if (isset($_GET['start_date']) && trim($_GET['start_date']) !== '') {
    $startDate = trim($_GET['start_date']);
    if (!isValidDate($startDate)) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter start_date harus berformat YYYY-MM-DD"
        ]);
        exit();
    }
    $conditions[] = "DATE(t.tanggal) >= ?";
    $types .= "s";
    $params[] = $startDate;
}

if (isset($_GET['end_date']) && trim($_GET['end_date']) !== '') {
    $endDate = trim($_GET['end_date']);
    if (!isValidDate($endDate)) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter end_date harus berformat YYYY-MM-DD"
        ]);
        exit();
    }
    $conditions[] = "DATE(t.tanggal) <= ?";
    $types .= "s";
    $params[] = $endDate;
}

if (isset($_GET['is_completed']) && trim((string) $_GET['is_completed']) !== '') {
    $rawCompleted = strtolower(trim((string) $_GET['is_completed']));
    if ($rawCompleted === '1' || $rawCompleted === 'true') {
        $isCompletedFilter = 1;
    } elseif ($rawCompleted === '0' || $rawCompleted === 'false') {
        $isCompletedFilter = 0;
    } else {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter is_completed harus bernilai 0, 1, true, atau false"
        ]);
        exit();
    }
    $conditions[] = "t.is_completed = ?";
    $types .= "i";
    $params[] = $isCompletedFilter;
}

$db = new Database();
$conn = $db->connect();

try {
    // 1. Ambil daftar header transaksi beserta username kasir/user
    $sql = "SELECT t.id, t.user_id, u.username, t.tanggal, t.total_transaksi, t.is_completed
            FROM transactions t
            INNER JOIN users u ON t.user_id = u.id";

    if (!empty($conditions)) {
        $sql .= " WHERE " . implode(" AND ", $conditions);
    }

    $sql .= " ORDER BY t.tanggal DESC, t.id DESC";

    $stmt = $conn->prepare($sql);
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }

    $stmt->execute();
    $result = $stmt->get_result();

    $transactionsById = [];
    $transactionIds = [];

    while ($row = $result->fetch_assoc()) {
        $txId = (int) $row['id'];
        $transactionIds[] = $txId;
        $transactionsById[$txId] = [
            "id" => $txId,
            "user_id" => (int) $row['user_id'],
            "username" => $row['username'],
            "tanggal" => $row['tanggal'],
            "total_transaksi" => (int) $row['total_transaksi'],
            "is_completed" => (bool) $row['is_completed'],
            "total_profit" => 0,
            "items" => []
        ];
    }
    $stmt->close();

    // 2. Ambil seluruh detail item dalam 1 query (menghindari N+1 query)
    if (!empty($transactionIds)) {
        $placeholders = implode(',', array_fill(0, count($transactionIds), '?'));
        $itemTypes = str_repeat('i', count($transactionIds));

        $itemSql = "SELECT tp.transaction_id, tp.product_id, p.name AS product_name,
                           p.imageUrl, p.urlType, p.kategori, c.name AS category_name,
                           p.isDeleted, tp.purchase_price, tp.selling_price,
                           tp.quantity, tp.subtotal
                    FROM transaction_products tp
                    INNER JOIN products p ON tp.product_id = p.id
                    INNER JOIN categories c ON p.kategori = c.id
                    WHERE tp.transaction_id IN ($placeholders)
                    ORDER BY tp.transaction_id DESC, tp.product_id ASC";

        $itemStmt = $conn->prepare($itemSql);
        $itemStmt->bind_param($itemTypes, ...$transactionIds);
        $itemStmt->execute();
        $itemResult = $itemStmt->get_result();

        while ($itemRow = $itemResult->fetch_assoc()) {
            $txId = (int) $itemRow['transaction_id'];
            $purchasePrice = (int) $itemRow['purchase_price'];
            $sellingPrice = (int) $itemRow['selling_price'];
            $quantity = (int) $itemRow['quantity'];
            $subtotal = (int) $itemRow['subtotal'];
            $profit = ($sellingPrice - $purchasePrice) * $quantity;

            $transactionsById[$txId]['total_profit'] += $profit;
            $transactionsById[$txId]['items'][] = [
                "product_id" => (int) $itemRow['product_id'],
                "product_name" => $itemRow['product_name'],
                "imageUrl" => ImagePathResolver::resolveProductUrl($itemRow['imageUrl'], $itemRow['urlType'], (int) $itemRow['product_id']),
                "urlType" => $itemRow['urlType'],
                "kategori" => (int) $itemRow['kategori'],
                "category_name" => $itemRow['category_name'],
                "isDeleted" => (bool) $itemRow['isDeleted'],
                "purchase_price" => $purchasePrice,
                "selling_price" => $sellingPrice,
                "quantity" => $quantity,
                "subtotal" => $subtotal,
                "profit" => $profit
            ];
        }
        $itemStmt->close();
    }

    echo json_encode(array_values($transactionsById));
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengambil data transaksi: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
