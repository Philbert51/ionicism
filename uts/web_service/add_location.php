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

function normalizeTime($timeStr) {
    $timeStr = trim((string) $timeStr);
    foreach (['H:i:s', 'H:i'] as $format) {
        $dt = DateTime::createFromFormat($format, $timeStr);
        if ($dt && $dt->format($format) === $timeStr) {
            return $dt->format('H:i:s');
        }
    }
    return null;
}

// Mendukung data dari FormData / x-www-form-urlencoded ($_POST) maupun JSON body
$input = $_POST;
if (empty($input)) {
    $json = json_decode(file_get_contents("php://input"), true);
    if (is_array($json)) {
        $input = $json;
    }
}

$name = isset($input['name']) ? trim((string) $input['name']) : '';
$address = isset($input['address']) ? trim((string) $input['address']) : '';
$rawLat = $input['latitude'] ?? null;
$rawLng = $input['longitude'] ?? null;
$rawOpenTime = $input['open_time'] ?? '';
$rawCloseTime = $input['close_time'] ?? '';

if ($name === '' || $address === '' || $rawLat === null || $rawLat === '' || $rawLng === null || $rawLng === '' || trim((string) $rawOpenTime) === '' || trim((string) $rawCloseTime) === '') {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "Field name, address, latitude, longitude, open_time, dan close_time wajib diisi"
    ]);
    exit();
}

$latitude = filter_var($rawLat, FILTER_VALIDATE_FLOAT);
$longitude = filter_var($rawLng, FILTER_VALIDATE_FLOAT);

if ($latitude === false || $latitude < -90 || $latitude > 90) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "latitude harus berupa angka antara -90 sampai 90"
    ]);
    exit();
}

if ($longitude === false || $longitude < -180 || $longitude > 180) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "longitude harus berupa angka antara -180 sampai 180"
    ]);
    exit();
}

$openTime = normalizeTime($rawOpenTime);
$closeTime = normalizeTime($rawCloseTime);

if ($openTime === null || $closeTime === null) {
    http_response_code(400);
    echo json_encode([
        "result" => "error",
        "message" => "open_time dan close_time harus berformat HH:MM atau HH:MM:SS (contoh: 08:00 atau 08:00:00)"
    ]);
    exit();
}

$db = new Database();
$conn = $db->connect();

try {
    $stmt = $conn->prepare(
        "INSERT INTO location (name, address, latitude, longitude, open_time, close_time)
         VALUES (?, ?, ?, ?, ?, ?)"
    );
    $stmt->bind_param("ssddss", $name, $address, $latitude, $longitude, $openTime, $closeTime);
    $stmt->execute();
    $newId = (int) $conn->insert_id;
    $stmt->close();

    echo json_encode([
        "result" => "success",
        "message" => "Lokasi berhasil disimpan",
        "data" => [
            "id" => $newId,
            "name" => $name,
            "address" => $address,
            "latitude" => (float) $latitude,
            "longitude" => (float) $longitude,
            "open_time" => $openTime,
            "close_time" => $closeTime
        ]
    ]);
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode([
        "result" => "error",
        "message" => "Gagal menyimpan lokasi: " . $e->getMessage()
    ]);
} finally {
    $db->close();
}
?>
