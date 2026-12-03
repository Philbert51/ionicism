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

function formatProductRow($row) {
    return [
        "id" => (int) $row['id'],
        "name" => $row['name'],
        "description" => $row['description'],
        "stock" => (int) $row['stock'],
        "sellingPrice" => (int) $row['sellingPrice'],
        "purchasePrice" => (int) $row['purchasePrice'],
        "imageUrl" => ImagePathResolver::resolveProductUrl($row['imageUrl'], $row['urlType'], (int) $row['id']),
        "urlType" => $row['urlType'],
        "kategori" => (int) $row['kategori'],
        "category_name" => $row['category_name'],
        "isDeleted" => (bool) $row['isDeleted']
    ];
}

// Opsional: parameter ?date=YYYY-MM-DD (default: hari ini / CURDATE())
$dateFilter = null;
if (isset($_GET['date']) && trim($_GET['date']) !== '') {
    $dateFilter = trim($_GET['date']);
    if (!isValidDate($dateFilter)) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter date harus berformat YYYY-MM-DD"
        ]);
        exit();
    }
}

// Opsional: parameter ?user_id=... untuk memfilter metrik penjualan berdasarkan kasir/user tertentu
$userId = null;
if (isset($_GET['user_id']) && $_GET['user_id'] !== '') {
    $parsedUserId = filter_var($_GET['user_id'], FILTER_VALIDATE_INT);
    if ($parsedUserId === false || $parsedUserId <= 0) {
        http_response_code(400);
        echo json_encode([
            "result" => "error",
            "message" => "Parameter user_id harus berupa angka bulat positif"
        ]);
        exit();
    }
    $userId = $parsedUserId;
}

$db = new Database();
$conn = $db->connect();

try {
    // Susun kondisi tanggal & user untuk query harian
    $todayWhere = ($dateFilter !== null) ? "DATE(t.tanggal) = ?" : "DATE(t.tanggal) = CURDATE()";
    $todayTypes = ($dateFilter !== null) ? "s" : "";
    $todayParams = ($dateFilter !== null) ? [$dateFilter] : [];

    if ($userId !== null) {
        $todayWhere .= " AND t.user_id = ?";
        $todayTypes .= "i";
        $todayParams[] = $userId;
    }

    // 1. Pendapatan hari ini & jumlah transaksi hari ini
    $revSql = "SELECT COALESCE(SUM(t.total_transaksi), 0) AS todays_revenue,
                      COUNT(*) AS todays_transaction_number
               FROM transactions t
               WHERE $todayWhere";
    $revStmt = $conn->prepare($revSql);
    if (!empty($todayParams)) {
        $revStmt->bind_param($todayTypes, ...$todayParams);
    }
    $revStmt->execute();
    $revRow = $revStmt->get_result()->fetch_assoc();
    $revStmt->close();

    $todaysRevenue = (int) $revRow['todays_revenue'];
    $todaysTransactionNumber = (int) $revRow['todays_transaction_number'];

    // 2. Keuntungan hari ini & total item terjual hari ini
    $profitSql = "SELECT COALESCE(SUM((tp.selling_price - tp.purchase_price) * tp.quantity), 0) AS todays_profit,
                         COALESCE(SUM(tp.quantity), 0) AS todays_items_sold
                  FROM transaction_products tp
                  INNER JOIN transactions t ON tp.transaction_id = t.id
                  WHERE $todayWhere";
    $profitStmt = $conn->prepare($profitSql);
    if (!empty($todayParams)) {
        $profitStmt->bind_param($todayTypes, ...$todayParams);
    }
    $profitStmt->execute();
    $profitRow = $profitStmt->get_result()->fetch_assoc();
    $profitStmt->close();

    $todaysProfit = (int) $profitRow['todays_profit'];
    $todaysItemsSold = (int) $profitRow['todays_items_sold'];

    // 3. Produk terlaris hari ini
    $todayBestSql = "SELECT p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
                            p.imageUrl, p.urlType, p.kategori, c.name AS category_name, p.isDeleted,
                            SUM(tp.quantity) AS total_qty
                     FROM transaction_products tp
                     INNER JOIN transactions t ON tp.transaction_id = t.id
                     INNER JOIN products p ON tp.product_id = p.id
                     INNER JOIN categories c ON p.kategori = c.id
                     WHERE $todayWhere
                     GROUP BY p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
                              p.imageUrl, p.urlType, p.kategori, c.name, p.isDeleted
                     ORDER BY total_qty DESC, p.id ASC
                     LIMIT 1";
    $todayBestStmt = $conn->prepare($todayBestSql);
    if (!empty($todayParams)) {
        $todayBestStmt->bind_param($todayTypes, ...$todayParams);
    }
    $todayBestStmt->execute();
    $todayBestRow = $todayBestStmt->get_result()->fetch_assoc();
    $todayBestStmt->close();

    $adaTodaysBestSeller = $todayBestRow !== null;
    $todaysBestSellerProduct = $adaTodaysBestSeller ? formatProductRow($todayBestRow) : null;
    $todaysBestSellerQty = $adaTodaysBestSeller ? (int) $todayBestRow['total_qty'] : 0;

    // 4. Jumlah produk aktif (isDeleted = 0)
    $countProdResult = $conn->query("SELECT COUNT(*) AS num_of_products FROM products WHERE isDeleted = 0");
    $countProdRow = $countProdResult->fetch_assoc();
    $numOfProducts = (int) $countProdRow['num_of_products'];

    // 5. Produk terlaris sepanjang waktu (all time)
    $allTimeSql = "SELECT p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
                          p.imageUrl, p.urlType, p.kategori, c.name AS category_name, p.isDeleted,
                          SUM(tp.quantity) AS total_qty
                   FROM transaction_products tp
                   INNER JOIN transactions t ON tp.transaction_id = t.id
                   INNER JOIN products p ON tp.product_id = p.id
                   INNER JOIN categories c ON p.kategori = c.id";
    if ($userId !== null) {
        $allTimeSql .= " WHERE t.user_id = ?";
    }
    $allTimeSql .= " GROUP BY p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
                              p.imageUrl, p.urlType, p.kategori, c.name, p.isDeleted
                     ORDER BY total_qty DESC, p.id ASC
                     LIMIT 1";

    $allTimeStmt = $conn->prepare($allTimeSql);
    if ($userId !== null) {
        $allTimeStmt->bind_param("i", $userId);
    }
    $allTimeStmt->execute();
    $allTimeRow = $allTimeStmt->get_result()->fetch_assoc();
    $allTimeStmt->close();

    $adaAllTimeBestSeller = $allTimeRow !== null;
    $bestSellerProduct = $adaAllTimeBestSeller ? formatProductRow($allTimeRow) : null;
    $bestSellerQty = $adaAllTimeBestSeller ? (int) $allTimeRow['total_qty'] : 0;

    echo json_encode([
        "todaysRevenue" => $todaysRevenue,
        "todaysProfit" => $todaysProfit,
        "todaysTransactionNumber" => $todaysTransactionNumber,
        "todaysItemsSold" => $todaysItemsSold,
        "todaysBestSellerProduct" => $todaysBestSellerProduct,
        "todaysBestSellerQty" => $todaysBestSellerQty,
        "numOfProducts" => $numOfProducts,
        "bestSellerProduct" => $bestSellerProduct,
        "bestSellerQty" => $bestSellerQty,
        "adaTodaysBestSeller" => $adaTodaysBestSeller,
        "adaAllTimeBestSeller" => $adaAllTimeBestSeller
    ]);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengambil data dashboard: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
