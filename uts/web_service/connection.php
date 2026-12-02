<?php
class Database {
    private $servername = "localhost";
    private $username = "simobile";
    private $password = "simobileMIAW67!";
    private $dbname = "simobile";
    private $conn;

    public function connect() {
        mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

        try {
            $this->conn = new mysqli(
                $this->servername,
                $this->username,
                $this->password,
                $this->dbname
            );
            $this->conn->set_charset("utf8mb4");
            return $this->conn;
        } catch (mysqli_sql_exception $e) {
            http_response_code(500);
            die(json_encode([
                "result" => "error",
                "message" => "Connection failed: " . $e->getMessage()
            ]));
        }
    }

    public function close() {
        if ($this->conn) {
            $this->conn->close();
            $this->conn = null;
        }
    }
}
?>
