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
    $conditions[] = "id = ?";
    $types .= "i";
    $params[] = $id;
}

if (isset($_GET['search']) && trim($_GET['search']) !== '') {
    $keyword = "%" . trim($_GET['search']) . "%";
    $conditions[] = "(name LIKE ? OR address LIKE ?)";
    $types .= "ss";
    $params[] = $keyword;
    $params[] = $keyword;
}

$db = new Database();
$conn = $db->connect();

try {
    $sql = "SELECT id, name, address, latitude, longitude, open_time, close_time
            FROM location";

    if (!empty($conditions)) {
        $sql .= " WHERE " . implode(" AND ", $conditions);
    }

    $sql .= " ORDER BY id ASC";

    $stmt = $conn->prepare($sql);
    if (!empty($params)) {
        $stmt->bind_param($types, ...$params);
    }

    $stmt->execute();
    $result = $stmt->get_result();

    $data = [];
    while ($row = $result->fetch_assoc()) {
        $row['id'] = (int) $row['id'];
        $row['latitude'] = (float) $row['latitude'];
        $row['longitude'] = (float) $row['longitude'];
        $data[] = $row;
    }

    echo json_encode($data);
    $stmt->close();
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal mengambil data lokasi: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
