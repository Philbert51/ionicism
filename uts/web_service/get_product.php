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

$db = new Database();
$conn = $db->connect();

try {
    $sql = "SELECT p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
                   p.imageUrl, p.urlType, p.kategori, c.name AS category_name, p.isDeleted
            FROM products p
            INNER JOIN categories c ON p.kategori = c.id
            WHERE 1=1";

    $params = [];
    $types = "";

    // Filter berdasarkan ID produk (tetap bisa mengambil produk soft-deleted untuk riwayat transaksi)
    if (isset($_GET['id']) && $_GET['id'] !== '') {
        $sql .= " AND p.id = ?";
        $types .= "i";
        $params[] = (int) $_GET['id'];
    } else {
        // Secara default hanya tampilkan produk aktif (isDeleted = 0)
        $includeDeleted = isset($_GET['include_deleted']) && $_GET['include_deleted'] == '1';
        if (!$includeDeleted) {
            $sql .= " AND p.isDeleted = 0";
        }
    }

    // Filter opsional berdasarkan kategori (mendukung ?kategori= maupun ?category_id=)
    $rawKategori = $_GET['kategori'] ?? ($_GET['category_id'] ?? null);
    if ($rawKategori !== null && $rawKategori !== '') {
        $sql .= " AND p.kategori = ?";
        $types .= "i";
        $params[] = (int) $rawKategori;
    }

    // Filter opsional pencarian nama produk
    if (isset($_GET['search']) && trim($_GET['search']) !== '') {
        $sql .= " AND p.name LIKE ?";
        $types .= "s";
        $params[] = "%" . trim($_GET['search']) . "%";
    }

    $sql .= " ORDER BY p.id ASC";

    $stmt = $conn->prepare($sql);
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }

    $stmt->execute();
    $result = $stmt->get_result();

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row['id'] = (int) $row['id'];
        $row['stock'] = (int) $row['stock'];
        $row['sellingPrice'] = (int) $row['sellingPrice'];
        $row['purchasePrice'] = (int) $row['purchasePrice'];
        $row['kategori'] = (int) $row['kategori'];
        $row['isDeleted'] = (bool) $row['isDeleted'];
        $row['imageUrl'] = ImagePathResolver::resolveProductUrl($row['imageUrl'], $row['urlType'], $row['id']);
        $data[] = $row;
    }

    echo json_encode($data);
    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengambil data produk: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
