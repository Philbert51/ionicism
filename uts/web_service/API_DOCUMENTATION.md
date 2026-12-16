# Dokumentasi PHP Web Service API

Dokumentasi ini menjelaskan arsitektur, cara kerja kode, parameter, contoh penggunaan, dan format output untuk Web Service PHP pengelolaan autentikasi (`users`), data produk (`products`), transaksi (`transactions`, `transaction_products`), ringkasan dashboard, dan lokasi toko (`location`) pada aplikasi Ionic/Angular.

---

## Daftar Isi

1. [Struktur Folder & Setup Awal](#1-struktur-folder--setup-awal)
2. [Cara Kerja Umum & Arsitektur API](#2-cara-kerja-umum--arsitektur-api)
3. [Dokumentasi Class Koneksi (`connection.php`)](#3-dokumentasi-class-koneksi-connectionphp)
   - [3.1 Image Path Resolver & Upload Base64 (`image_helper.php`)](#31-image-path-resolver--upload-base64-image_helperphp)
4. [Skema Tabel Terkait](#4-skema-tabel-terkait)
5. [Ringkasan Endpoint](#5-ringkasan-endpoint)
6. [Detail Endpoint](#6-detail-endpoint)
   - [6.1 `get_product.php` — Ambil Data Produk](#61-get_productphp--ambil-data-produk)
   - [6.2 `create_product.php` — Tambah Produk Baru](#62-create_productphp--tambah-produk-baru)
   - [6.3 `update_product.php` — Perbarui Produk](#63-update_productphp--perbarui-produk)
   - [6.4 `delete_product.php` — Hapus Produk (Soft Delete)](#64-delete_productphp--hapus-produk-soft-delete)
   - [6.5 `add_transaction.php` — Tambah Transaksi Baru](#65-add_transactionphp--tambah-transaksi-baru)
   - [6.6 `get_transaction.php` — Ambil Data Transaksi](#66-get_transactionphp--ambil-data-transaksi)
   - [6.7 `register.php` — Registrasi User Baru](#67-registerphp--registrasi-user-baru)
   - [6.8 `login.php` — Login User](#68-loginphp--login-user)
   - [6.9 `get_dashboard.php` — Ringkasan Dashboard](#69-get_dashboardphp--ringkasan-dashboard)
   - [6.10 `get_location.php` — Ambil Data Lokasi](#610-get_locationphp--ambil-data-lokasi)
   - [6.11 `add_location.php` — Tambah Lokasi Baru](#611-add_locationphp--tambah-lokasi-baru)
   - [6.12 `update_location.php` — Perbarui Lokasi](#612-update_locationphp--perbarui-lokasi)
   - [6.13 `delete_location.php` — Hapus Lokasi](#613-delete_locationphp--hapus-lokasi)
   - [6.14 `change_password.php` — Ubah Password User](#614-change_passwordphp--ubah-password-user)
   - [6.15 `change_account.php` — Ubah Profil Akun User](#615-change_accountphp--ubah-profil-akun-user)
   - [6.16 `get_profile.php` — Ambil Data Profil User](#616-get_profilephp--ambil-data-profil-user)
   - [6.17 `get_category.php` — Ambil Data Kategori](#617-get_categoryphp--ambil-data-kategori)
   - [6.18 `cek_koneksi.php` — Cek Koneksi Server & Database](#618-cek_koneksiphp--cek-koneksi-server--database)
7. [Daftar HTTP Status Code](#7-daftar-http-status-code)
8. [Troubleshooting Umum](#8-troubleshooting-umum)

---

## 1. Struktur Folder & Setup Awal

```text
web_service/
├── connection.php          # Class Database untuk koneksi MySQLi
├── image_helper.php        # Class ImagePathResolver (simpan base_64 & resolve URL profile/product)
├── cek_koneksi.php         # Endpoint health-check koneksi server & database
├── get_product.php         # Endpoint READ produk (semua / filter / by ID)
├── get_category.php        # Endpoint READ kategori produk (semua / filter / by ID)
├── create_product.php      # Endpoint CREATE produk baru
├── update_product.php      # Endpoint UPDATE produk aktif
├── delete_product.php      # Endpoint SOFT DELETE produk
├── add_transaction.php     # Endpoint CREATE transaksi + detail item & potong stok
├── get_transaction.php     # Endpoint READ riwayat transaksi + detail item
├── register.php            # Endpoint registrasi akun user baru (password bcrypt)
├── login.php               # Endpoint autentikasi login user
├── change_password.php     # Endpoint ubah password user (verifikasi password lama)
├── change_account.php      # Endpoint ubah profil akun (username, foto profil, url_type)
├── get_profile.php         # Endpoint READ profil user by user_id / username
├── get_dashboard.php       # Endpoint ringkasan metrik dashboard (hari ini & all-time)
├── get_location.php        # Endpoint READ lokasi toko (semua / filter / by ID)
├── add_location.php        # Endpoint CREATE lokasi toko baru
├── update_location.php     # Endpoint UPDATE lokasi toko
├── delete_location.php     # Endpoint DELETE lokasi toko
├── API_DOCUMENTATION.md    # Dokumentasi API ini
├── DEPLOY_UBUNTU.md        # Panduan deploy Ubuntu + MySQL + Nginx
├── db/
│   ├── database.sql        # Skema tabel database
│   └── seeder.sql          # Data awal (seed data)
└── example/
    ├── example_pastas.php
    └── example_new_pasta.php
```

### Langkah Setup

1. **Import Skema Database**
   - Jalankan `db/database.sql` di phpMyAdmin / MySQL client.
   - _(Opsional)_ Jalankan `db/seeder.sql` untuk mengisi data contoh (user `admin`, 6 kategori, 14 produk, 15 transaksi).
2. **Konfigurasi Koneksi Database**
   - Buka `connection.php` lalu sesuaikan 4 properti kredensial sesuai environment lokal (XAMPP/Laragon) atau hosting:
     ```php
     private $servername = "localhost";
     private $username   = "root";
     private $password   = "";
     private $dbname     = "pos_db";
     ```
3. **Letakkan di Document Root Web Server**
   - Salin folder `web_service/` ke folder server PHP (misalnya `C:\xampp\htdocs\web_service\` atau folder `public_html` hosting).
   - Contoh **Base URL**:
     - Lokal: `http://localhost/web_service`
     - Hosting: `https://domain-anda.com/web_service`

---

## 2. Cara Kerja Umum & Arsitektur API

### Alur Request–Response

```mermaid
flowchart LR
    Client["Ionic / Angular Client"] -->|"HTTP Request (GET / POST / PUT / DELETE)"| CORS["Header CORS & Cek Preflight OPTIONS"]
    CORS --> Parse["Ambil & Validasi Input ($_GET / $_POST / JSON Body)"]
    Parse -->|"Validasi gagal"| Err400["HTTP 400 JSON Error"]
    Parse -->|"Valid"| DB["Database::connect() (connection.php)"]
    DB --> Stmt["Prepared Statement (mysqli->prepare & bind_param)"]
    Stmt --> MySQL[("MySQL / MariaDB")]
    MySQL --> Stmt
    Stmt -->|"Sukses"| Res200["HTTP 200 JSON Response"]
    Stmt -->|"Tidak ditemukan"| Err404["HTTP 404 JSON Error"]
    Stmt -->|"SQL Error"| Err500["HTTP 500 JSON Error"]
    Res200 --> Close["Database::close() (blok finally)"]
    Err404 --> Close
    Err500 --> Close
```

### Karakteristik Teknis

- **CORS & Preflight (`OPTIONS`)**:
  Setiap endpoint mengirim header `Access-Control-Allow-Origin: *`, `Access-Control-Allow-Headers: *`, `Access-Control-Allow-Methods`, dan `Content-Type: application/json; charset=UTF-8`. Jika browser mengirim _preflight request_ `OPTIONS`, server langsung membalas HTTP `200` dan menghentikan eksekusi sebelum membuka koneksi database.
- **Dukungan Multi-Format Input**:
  Pada endpoint `POST`/`PUT`/`DELETE` (`create_product.php`, `update_product.php`, `delete_product.php`, `add_transaction.php`, `register.php`, `login.php`, `change_password.php`, `change_account.php`, `add_location.php`, `update_location.php`, dan `delete_location.php`), server membaca `$_POST` terlebih dahulu (`application/x-www-form-urlencoded` atau `multipart/form-data` / `FormData`). Jika `$_POST` kosong, server otomatis membaca body mentah dari `php://input` dan mem-parse-nya sebagai JSON (`application/json`). Hal ini membuat API langsung kompatibel dengan `HttpClient.post(url, object)` maupun `HttpClient.post(url, formData)` di Angular/Ionic.
- **Keamanan SQL Injection**:
  Semua query dengan parameter menggunakan _Prepared Statement_ (`$conn->prepare(...)` + `$stmt->bind_param(...)`), tidak pernah menggabungkan input user secara langsung ke string SQL.
- **Konsep Soft Delete (`is_deleted`)**:
  Penghapusan produk tidak menggunakan `DELETE FROM products`, melainkan mengubah kolom `is_deleted` menjadi `1`. Alasannya, tabel `transaction_products` memiliki constraint `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT` sehingga riwayat transaksi lama tetap dapat menampilkan nama/detail produk yang sudah dihapus dari katalog aktif.
- **Manajemen Resource**:
  Setiap endpoint memanggil `$db->close()` di dalam blok `finally` sehingga koneksi database selalu ditutup baik saat query berhasil maupun saat terjadi exception.

---

## 3. Dokumentasi Class Koneksi (`connection.php`)

File `connection.php` mendefinisikan class `Database` yang bertugas mengelola siklus hidup koneksi MySQLi.

### Kode & Penjelasan

```php
class Database {
    private $servername = "localhost";
    private $username = "root";
    private $password = "";
    private $dbname = "pos_db";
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
```

### Detail Member Class

| Member                                             | Visibilitas | Fungsi                                                                                                                                                                                                                                         |
| :------------------------------------------------- | :---------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `$servername`, `$username`, `$password`, `$dbname` | `private`   | Menyimpan konfigurasi kredensial server MySQL/MariaDB.                                                                                                                                                                                         |
| `$conn`                                            | `private`   | Menyimpan instance objek `mysqli` yang sedang aktif.                                                                                                                                                                                           |
| `connect()`                                        | `public`    | Mengaktifkan mode exception (`MYSQLI_REPORT_ERROR \| MYSQLI_REPORT_STRICT`), membuat objek `mysqli`, mengatur charset `utf8mb4`, lalu mengembalikan objek `$conn`. Jika gagal, mengirim HTTP `500` beserta JSON error dan menghentikan script. |
| `close()`                                          | `public`    | Menutup koneksi `$conn` jika masih terbuka dan mereset properti menjadi `null`.                                                                                                                                                                |

### Cara Menggunakan di Endpoint PHP Lain

```php
require_once "connection.php";

$db = new Database();
$conn = $db->connect();

try {
    // Jalankan query menggunakan $conn
} catch (mysqli_sql_exception $e) {
    http_response_code(500);
    echo json_encode(["result" => "error", "message" => $e->getMessage()]);
} finally {
    $db->close();
}
```

### 3.1 Image Path Resolver & Upload Base64 (`image_helper.php`)

File `image_helper.php` menyediakan class `ImagePathResolver` untuk menyeragamkan penyimpanan gambar lokal berbasis `base_64` dan pemetaan URL gambar **profil** maupun **produk**:

| Tipe (`$type`) | Path Fisik di Server                | Format Tersimpan di Database       | Hasil `resolveUrl()` (`url_type = 'local'`)         |
| :------------- | :---------------------------------- | :--------------------------------- | :-------------------------------------------------- |
| `profile`      | `<__DIR__>/assets/profile/{id}.jpg` | `simobile/assets/profile/{id}.jpg` | `http(s)://<HOST>/simobile/assets/profile/{id}.jpg` |
| `product`      | `<__DIR__>/assets/product/{id}.jpg` | `simobile/assets/product/{id}.jpg` | `http(s)://<HOST>/simobile/assets/product/{id}.jpg` |

#### Method Utama `ImagePathResolver`

- `getProfilePaths(int $userId)` / `getProductPaths(int $productId)`: mengembalikan array `["disk_dir", "disk_path", "db_path"]`.
- `saveBase64Image(string $base64Input, string $type, int $id)`:
  - Mendukung string dengan prefix data URI (`data:image/png;base64,...`) maupun raw base64.
  - Memvalidasi format base64, batas ukuran maksimal **5 MB**, dan keabsahan binary gambar (`getimagesizefromstring`).
  - Otomatis membuat folder `assets/profile` atau `assets/product` jika belum ada, lalu menyimpan sebagai JPEG (`.jpg`) menggunakan GD (fallback `file_put_contents` bila GD tidak aktif).
- `resolveProfileUrl(?string $storedPath, string $urlType, ?int $userId)` & `resolveProductUrl(?string $storedPath, string $urlType, ?int $productId)`:
  - Dipakai langsung pada field output asli (`profile_picture` untuk user dan `imageUrl` untuk produk) tanpa menambah properti baru di JSON response.
  - Jika `url_type = 'external'` -> mengembalikan URL apa adanya.
  - Jika `url_type = 'local'` -> mengubah path DB (`simobile/assets/...`) menjadi full URL lengkap dengan _cache busting_ otomatis (`http(s)://<HOST>/simobile/assets/...?v=<filemtime>`) secara otomatis di `login.php`, `register.php`, `change_account.php`, `get_profile.php`, `get_product.php`, `create_product.php`, `update_product.php`, `get_transaction.php`, dan `get_dashboard.php`, sehingga saat file dengan nama sama (mis. `2.jpg`) ditimpa, browser/Ionic langsung memuat gambar terbaru.
- `normalizeToDbPath(?string $inputPath, string $urlType)`: memastikan saat frontend mengirim ulang full URL (termasuk query `?v=...`) untuk `url_type = 'local'`, kolom database tetap tersimpan bersih dalam format `simobile/assets/...`.

> **Catatan Deploy Ubuntu/Nginx**: Pastikan folder `assets/profile` dan `assets/product` dimiliki user `www-data` (`chown -R www-data:www-data /var/www/simobile`) agar PHP-FPM bisa menulis file `.jpg`, serta pastikan blok `location ^~ /simobile/assets/` di Nginx melayani file statis dan memblokir eksekusi `.php`.

---

## 4. Skema Tabel Terkait

Endpoint autentikasi beroperasi pada tabel `users`:

| Kolom (`users`)   | Tipe SQL                   | Nullable | Default      | Keterangan                                                                       |
| :---------------- | :------------------------- | :------- | :----------- | :------------------------------------------------------------------------------- |
| `id`              | `INT AUTO_INCREMENT`       | Tidak    | —            | Primary Key                                                                      |
| `username`        | `VARCHAR(100)`             | Tidak    | —            | Username unik (`UNIQUE`)                                                         |
| `password`        | `VARCHAR(255)`             | Tidak    | —            | Hash password (`password_hash()` PHP), tidak pernah dikembalikan di response API |
| `profile_picture` | `TEXT`                     | Ya       | `NULL`       | Path file lokal atau URL foto profil eksternal                                   |
| `url_type`        | `ENUM('local','external')` | Tidak    | `'external'` | Sumber foto profil (`local` atau `external`)                                     |

Endpoint produk beroperasi pada tabel `products` yang berelasi _Many-to-One_ dengan `categories`:

| Kolom (`products`) | Tipe SQL                   | Nullable | Default      | Keterangan                                       |
| :----------------- | :------------------------- | :------- | :----------- | :----------------------------------------------- |
| `id`               | `INT AUTO_INCREMENT`       | Tidak    | —            | Primary Key                                      |
| `name`             | `VARCHAR(255)`             | Tidak    | —            | Nama produk                                      |
| `description`      | `TEXT`                     | Ya       | `NULL`       | Deskripsi produk                                 |
| `stock`            | `INT`                      | Tidak    | `0`          | Jumlah stok tersedia                             |
| `sellingPrice`     | `INT`                      | Tidak    | —            | Harga jual (Rupiah)                              |
| `purchasePrice`    | `INT`                      | Tidak    | —            | Harga beli/modal (Rupiah)                        |
| `imageUrl`         | `TEXT`                     | Ya       | `NULL`       | Path file lokal atau URL gambar eksternal        |
| `urlType`          | `ENUM('local','external')` | Tidak    | `'external'` | Sumber gambar (`local` atau `external`)          |
| `kategori`         | `INT`                      | Tidak    | —            | Foreign Key ke `categories(id)`                  |
| `isDeleted`        | `TINYINT(1)`               | Tidak    | `0`          | Status soft delete (`0` = aktif, `1` = terhapus) |

> **Catatan Foreign Key**: `kategori` wajib merujuk ke `id` yang valid di tabel `categories` (pada seed data: `1` = Makanan, `2` = Minuman, `3` = Elektronik, `4` = Perabotan, `5` = Alat Tulis, `6` = Obat-obatan).

Endpoint transaksi beroperasi pada tabel `transactions` dan tabel pivot `transaction_products`:

| Kolom (`transactions`) | Tipe SQL             | Nullable | Default             | Keterangan                                                      |
| :--------------------- | :------------------- | :------- | :------------------ | :-------------------------------------------------------------- |
| `id`                   | `INT AUTO_INCREMENT` | Tidak    | —                   | Primary Key                                                     |
| `user_id`              | `INT`                | Tidak    | —                   | Foreign Key ke `users(id)`                                      |
| `tanggal`              | `DATETIME`           | Tidak    | `CURRENT_TIMESTAMP` | Waktu transaksi dibuat                                          |
| `total_transaksi`      | `BIGINT`             | Tidak    | `0`                 | Total seluruh subtotal item dalam transaksi                     |
| `is_completed`         | `TINYINT`            | Tidak    | `0`                 | Status transaksi (`0` = belum selesai/keranjang, `1` = selesai) |

| Kolom (`transaction_products`) | Tipe SQL | Nullable | Default | Keterangan                                                            |
| :----------------------------- | :------- | :------- | :------ | :-------------------------------------------------------------------- |
| `transaction_id`               | `INT`    | Tidak    | —       | Composite PK, Foreign Key ke `transactions(id)` (`ON DELETE CASCADE`) |
| `product_id`                   | `INT`    | Tidak    | —       | Composite PK, Foreign Key ke `products(id)` (`ON DELETE RESTRICT`)    |
| `purchase_price`               | `INT`    | Tidak    | —       | Snapshot harga beli produk saat transaksi terjadi                     |
| `selling_price`                | `INT`    | Tidak    | —       | Snapshot harga jual produk saat transaksi terjadi                     |
| `quantity`                     | `INT`    | Tidak    | —       | Jumlah barang yang dibeli                                             |
| `subtotal`                     | `BIGINT` | Tidak    | —       | Hasil `selling_price * quantity`                                      |

Endpoint lokasi beroperasi pada tabel `location`:

| Kolom (`location`) | Tipe SQL             | Nullable | Default | Keterangan                          |
| :----------------- | :------------------- | :------- | :------ | :---------------------------------- |
| `id`               | `INT AUTO_INCREMENT` | Tidak    | —       | Primary Key                         |
| `name`             | `VARCHAR(255)`       | Tidak    | —       | Nama lokasi / cabang toko           |
| `address`          | `TEXT`               | Tidak    | —       | Alamat lengkap lokasi               |
| `latitude`         | `DECIMAL(10, 8)`     | Tidak    | —       | Koordinat lintang (`-90` s.d. `90`) |
| `longitude`        | `DECIMAL(11, 8)`     | Tidak    | —       | Koordinat bujur (`-180` s.d. `180`) |
| `open_time`        | `TIME`               | Tidak    | —       | Jam buka (`HH:MM:SS`)               |
| `close_time`       | `TIME`               | Tidak    | —       | Jam tutup (`HH:MM:SS`)              |

---

## 5. Ringkasan Endpoint

| Endpoint               | HTTP Method      | Fungsi                                                                                          | Format Response Sukses                                                   |
| :--------------------- | :--------------- | :---------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------- |
| `/get_product.php`     | `GET`            | Mengambil daftar produk / filter / detail by ID                                                 | JSON Array `[ { ... }, ... ]`                                            |
| `/create_product.php`  | `POST`           | Menambahkan produk baru                                                                         | JSON Object `{ "result": "success", "message": "...", "id": 15 }`        |
| `/update_product.php`  | `POST`, `PUT`    | Memperbarui data produk aktif                                                                   | JSON Object `{ "result": "success", "message": "..." }`                  |
| `/delete_product.php`  | `POST`, `DELETE` | Menghapus produk secara _soft delete_                                                           | JSON Object `{ "result": "success", "message": "..." }`                  |
| `/add_transaction.php` | `POST`           | Membuat transaksi baru, menyimpan detail item, dan mengurangi stok                              | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/get_transaction.php` | `GET`            | Mengambil riwayat transaksi lengkap dengan item & profit (semua / filter / by ID)               | JSON Array `[ { ... "items": [ ... ] }, ... ]`                           |
| `/register.php`        | `POST`           | Mendaftarkan akun user baru dengan password ter-hash (`bcrypt`)                                 | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/login.php`           | `POST`           | Memverifikasi kredensial login user (`password_verify`)                                         | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/get_dashboard.php`   | `GET`            | Mengambil ringkasan penjualan hari ini, produk terlaris, dan jumlah produk aktif                | JSON Object `{ "todaysRevenue": ..., "todaysProfit": ..., ... }`         |
| `/get_location.php`    | `GET`            | Mengambil daftar lokasi toko (semua / filter pencarian / by ID)                                 | JSON Array `[ { "id": ..., "name": ..., ... }, ... ]`                    |
| `/add_location.php`    | `POST`           | Menambahkan lokasi toko baru                                                                    | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/update_location.php` | `POST`, `PUT`    | Memperbarui data lokasi toko berdasarkan `id`                                                   | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/delete_location.php` | `POST`, `DELETE` | Menghapus data lokasi toko berdasarkan `id`                                                     | JSON Object `{ "result": "success", "message": "..." }`                  |
| `/change_password.php` | `POST`, `PUT`    | Mengubah password user setelah verifikasi password lama                                         | JSON Object `{ "result": "success", "message": "..." }`                  |
| `/change_account.php`  | `POST`, `PUT`    | Memperbarui profil akun (`username`, `profile_picture`, `url_type`; mendukung _partial update_) | JSON Object `{ "result": "success", "message": "...", "data": { ... } }` |
| `/get_profile.php`     | `GET`            | Mengambil data profil user terbaru berdasarkan `user_id`/`id` atau `username`                   | JSON Object `{ "result": "success", "data": { ... } }`                   |
| `/get_category.php`    | `GET`            | Mengambil daftar kategori produk (semua / filter pencarian / by ID)                             | JSON Array `[ { "id": 1, "name": "Makanan" }, ... ]`                     |
| `/cek_koneksi.php`     | `GET`, `POST`    | Mengecek ketersediaan koneksi ke server PHP & MySQL (health check)                              | JSON Object `{ "result": "success", "message": "Berhasil" }`             |

---

## 6. Detail Endpoint

---

### 6.1 `get_product.php` — Ambil Data Produk

Mengambil data produk dari tabel `products` yang di-`INNER JOIN` dengan tabel `categories` agar sekaligus menyertakan nama kategori (`category_name`).

- **URL**: `GET {BASE_URL}/get_product.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membuka koneksi menggunakan `Database::connect()`.
2. Menyusun query dasar:
   ```sql
   SELECT p.id, p.name, p.description, p.stock, p.sellingPrice, p.purchasePrice,
          p.imageUrl, p.urlType, p.kategori, c.name AS category_name, p.isDeleted
   FROM products p
   INNER JOIN categories c ON p.kategori = c.id
   WHERE 1=1
   ```
3. Menambahkan klausa `AND` secara dinamis ke `$sql`, `$types`, dan `$params` sesuai query string yang dikirim:
   - Jika `id` diisi -> menambahkan `AND p.id = ?` (tipe `i`). Filter `isDeleted` **tidak** diterapkan pada mode ini agar detail produk pada transaksi lama tetap bisa diambil meski produk sudah di-soft-delete.
   - Jika `id` tidak diisi -> menambahkan `AND p.isDeleted = 0`, kecuali jika `include_deleted=1`.
   - Jika `kategori` (atau alias `category_id`) diisi -> menambahkan `AND p.kategori = ?` (tipe `i`).
   - Jika `search` diisi -> menambahkan `AND p.name LIKE ?` dengan nilai `"%<search>%"` (tipe `s`).
4. Mengurutkan hasil dengan `ORDER BY p.id ASC`.
5. Mengeksekusi prepared statement (`$stmt->bind_param($types, ...$params)` bila ada filter).
6. Melakukan casting tipe data secara eksplisit agar output JSON konsisten dengan TypeScript (`id`, `stock`, `sellingPrice`, `purchasePrice`, `kategori` menjadi `int`; `isDeleted` menjadi `bool`) serta me-resolve `imageUrl` via `ImagePathResolver::resolveProductUrl`.
7. Mengembalikan array JSON `$data` (array kosong `[]` bila tidak ada data yang cocok).

#### Parameter yang Diterima (Query String)

| Parameter                         | Lokasi          | Tipe       | Wajib | Default | Keterangan                                                                                                  |
| :-------------------------------- | :-------------- | :--------- | :---- | :------ | :---------------------------------------------------------------------------------------------------------- |
| `id`                              | Query (`$_GET`) | `int`      | Tidak | —       | Ambil produk berdasarkan ID spesifik (termasuk jika `isDeleted = 1`).                                       |
| `kategori` _(atau `category_id`)_ | Query (`$_GET`) | `int`      | Tidak | —       | Filter produk berdasarkan ID kategori.                                                                      |
| `search`                          | Query (`$_GET`) | `string`   | Tidak | —       | Pencarian parsial nama produk (`LIKE %search%`, case-insensitive pada `utf8mb4_unicode_ci`).                |
| `include_deleted`                 | Query (`$_GET`) | `0` \| `1` | Tidak | `0`     | Jika `1`, ikut menampilkan produk yang sudah di-soft-delete (`isDeleted = 1`). Diabaikan jika `id` dikirim. |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# 1. Ambil semua produk aktif
curl -X GET "http://localhost/web_service/get_product.php"

# 2. Ambil 1 produk berdasarkan ID
curl -X GET "http://localhost/web_service/get_product.php?id=1"

# 3. Filter kategori Makanan (id=1) dan cari kata "mie"
curl -X GET "http://localhost/web_service/get_product.php?category_id=1&search=mie"

# 4. Ambil semua produk termasuk yang sudah dihapus (soft delete)
curl -X GET "http://localhost/web_service/get_product.php?include_deleted=1"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
// Ambil semua produk aktif
this.http.get<any[]>(`${this.baseUrl}/get_product.php`).subscribe((products) => {
  console.log(products);
});

// Cari produk dengan query params
this.http
  .get<any[]>(`${this.baseUrl}/get_product.php`, {
    params: { category_id: "1", search: "indomie" },
  })
  .subscribe((products) => {
    console.log(products);
  });
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
[
  {
    "id": 1,
    "name": "Indomie Mie Goreng",
    "description": "Mie instan goreng Indonesia.",
    "stock": 45,
    "sellingPrice": 3500,
    "purchasePrice": 2800,
    "imageUrl": "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full//93/MTA-2583228/indomie_indomie-goreng-mie-instan--85g--_full02.jpg",
    "urlType": "external",
    "kategori": 1,
    "category_name": "Makanan",
    "isDeleted": false
  }
]
```

> Jika tidak ada produk yang cocok dengan filter, respons tetap HTTP `200 OK` dengan body `[]`.

**Penjelasan Field Output:**

| Field           | Tipe JSON               | Keterangan                                                            |
| :-------------- | :---------------------- | :-------------------------------------------------------------------- |
| `id`            | `number`                | ID unik produk                                                        |
| `name`          | `string`                | Nama produk                                                           |
| `description`   | `string \| null`        | Deskripsi produk                                                      |
| `stock`         | `number`                | Jumlah stok saat ini                                                  |
| `sellingPrice`  | `number`                | Harga jual                                                            |
| `purchasePrice` | `number`                | Harga beli                                                            |
| `imageUrl`      | `string \| null`        | URL gambar (otomatis di-resolve ke full URL saat `urlType = 'local'`) |
| `urlType`       | `"local" \| "external"` | Tipe sumber gambar                                                    |
| `kategori`      | `number`                | ID kategori produk                                                    |
| `category_name` | `string`                | Nama kategori hasil `JOIN` dari tabel `categories`                    |
| `isDeleted`     | `boolean`               | `false` = aktif, `true` = terhapus (soft delete)                      |

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengambil data produk: <detail error>"
}
```

---

### 6.2 `create_product.php` — Tambah Produk Baru

Menambahkan satu baris produk baru ke tabel `products` dengan nilai default `is_deleted = 0`.

- **URL**: `POST {BASE_URL}/create_product.php`
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST`; jika kosong, fallback membaca JSON dari `php://input`.
2. Mengambil, membersihkan (`trim`), dan mengonversi tipe tiap field (`int` untuk angka).
3. Memvalidasi:
   - Field wajib: `name` (tidak boleh kosong), `sellingPrice`, `purchasePrice`, dan `kategori` _(juga menerima alias lama `selling_price`, `purchase_price`, `category_id`)_.
   - Nilai `urlType` _(atau `url_type`)_ harus `'local'` atau `'external'` (validasi ketat `in_array(..., true)`).
   - Jika gagal validasi -> langsung mengembalikan HTTP `400`.
4. Membuka koneksi DB lalu menjalankan prepared statement:
   ```sql
   INSERT INTO products
     (name, description, stock, sellingPrice, purchasePrice, imageUrl, urlType, kategori, isDeleted)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)
   ```
   dengan tipe binding `"ssiiissi"`.
5. Jika berhasil, mengembalikan `result: "success"` beserta `id`, `imageUrl` (ter-resolve), dan `urlType`.

#### Parameter yang Diterima (Body)

| Parameter                                  | Lokasi | Tipe     | Wajib  | Default      | Validasi / Keterangan                                                                                                                            |
| :----------------------------------------- | :----- | :------- | :----- | :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                     | Body   | `string` | **Ya** | —            | Tidak boleh string kosong setelah `trim`.                                                                                                        |
| `description`                              | Body   | `string` | Tidak  | `""`         | Deskripsi produk.                                                                                                                                |
| `stock`                                    | Body   | `int`    | Tidak  | `0`          | Jumlah stok awal produk.                                                                                                                         |
| `sellingPrice` _(alias `selling_price`)_   | Body   | `int`    | **Ya** | —            | Harga jual produk (angka bulat).                                                                                                                 |
| `purchasePrice` _(alias `purchase_price`)_ | Body   | `int`    | **Ya** | —            | Harga beli/modal produk (angka bulat).                                                                                                           |
| `imageUrl` _(alias `image_url`)_           | Body   | `string` | Tidak  | `""`         | URL gambar eksternal (otomatis diisi `simobile/assets/product/{id}.jpg` jika `base_64` dikirim).                                                 |
| `urlType` _(alias `url_type`)_             | Body   | `string` | Tidak  | `"external"` | Hanya menerima `"local"` atau `"external"` (otomatis menjadi `"local"` jika `base_64` dikirim).                                                  |
| `base_64`                                  | Body   | `string` | Tidak  | —            | Opsional. Gambar base64 (dengan/tanpa prefix `data:image/...;base64,`, maks. 5 MB) yang otomatis disimpan ke `simobile/assets/product/{id}.jpg`. |
| `kategori` _(alias `category_id`)_         | Body   | `int`    | **Ya** | —            | Harus merupakan `id` yang ada di tabel `categories`.                                                                                             |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/create_product.php" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Chitato Sapi Panggang",
    "description": "Keripik kentang rasa sapi panggang 68g.",
    "stock": 25,
    "selling_price": 11000,
    "purchase_price": 8500,
    "image_url": "https://example.com/chitato.jpg",
    "url_type": "external",
    "category_id": 1
  }'
```

**Menggunakan `curl` (Form URL-Encoded / `$_POST`):**

```bash
curl -X POST "http://localhost/web_service/create_product.php" \
  -d "name=Chitato Sapi Panggang" \
  -d "description=Keripik kentang rasa sapi panggang 68g." \
  -d "stock=25" \
  -d "selling_price=11000" \
  -d "purchase_price=8500" \
  -d "image_url=https://example.com/chitato.jpg" \
  -d "url_type=external" \
  -d "category_id=1"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
const payload = {
  name: "Chitato Sapi Panggang",
  description: "Keripik kentang rasa sapi panggang 68g.",
  stock: 25,
  selling_price: 11000,
  purchase_price: 8500,
  image_url: "https://example.com/chitato.jpg",
  url_type: "external",
  category_id: 1,
};

this.http.post<any>(`${this.baseUrl}/create_product.php`, payload).subscribe((res) => {
  if (res.result === "success") {
    console.log("Produk tersimpan dengan ID:", res.id);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Produk berhasil disimpan",
  "id": 15
}
```

**Validasi Gagal (field wajib kosong) — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Field name, selling_price, purchase_price, dan category_id wajib diisi"
}
```

**Validasi Gagal (`url_type` tidak valid) — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "url_type harus bernilai 'local' atau 'external'"
}
```

**Error SQL (misalnya `category_id` tidak ada di tabel `categories`) — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal simpan data: Cannot add or update a child row: a foreign key constraint fails ..."
}
```

---

### 6.3 `update_product.php` — Perbarui Produk

Memperbarui seluruh field utama dari produk yang masih aktif (`is_deleted = 0`) berdasarkan `id`.

- **URL**: `POST {BASE_URL}/update_product.php` _(juga mendukung `PUT` dengan JSON body)_
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` dengan fallback JSON dari `php://input`.
2. Memvalidasi field wajib (`id`, `name`, `stock`, `sellingPrice`, `purchasePrice`, `kategori`) serta nilai `urlType` (`'local'` / `'external'`). _(Tetap mendukung alias lama `selling_price`, `purchase_price`, `image_url`, `url_type`, `category_id`.)_ Jika gagal -> HTTP `400`.
3. Mengecek keberadaan produk aktif terlebih dahulu:
   ```sql
   SELECT id FROM products WHERE id = ? AND isDeleted = 0
   ```

   - Jika tidak ditemukan (ID tidak ada atau produk sudah di-soft-delete) -> mengembalikan HTTP `404`.
   - Pengecekan ini sengaja dilakukan terpisah dari `$stmt->affected_rows` agar saat pengguna menyimpan form tanpa mengubah nilai apa pun, API tetap mengembalikan `result: "success"` dan tidak salah melapor error.
4. Penanganan gambar produk:
   - Jika `base_64` dikirim -> disimpan ke `assets/product/{id}.jpg`, kolom `imageUrl` diset ke `simobile/assets/product/{id}.jpg`, dan `urlType` menjadi `'local'`.
   - Jika `urlType = 'local'` tanpa `base_64` -> apabila `imageUrl` sudah berupa path lokal produk (`/simobile/assets/product/...`), dinormalisasi menjadi `simobile/assets/product/{id}.jpg` oleh `ImagePathResolver::normalizeToDbPath`; apabila `imageUrl` kosong atau berupa URL eksternal pihak ketiga, otomatis fallback `urlType` ke `'external'`.
5. Menjalankan prepared statement update:
   ```sql
   UPDATE products
   SET name = ?, description = ?, stock = ?, sellingPrice = ?, purchasePrice = ?,
       imageUrl = ?, urlType = ?, kategori = ?
   WHERE id = ? AND isDeleted = 0
   ```
   dengan tipe binding `"ssiiissii"`.
6. Mengembalikan JSON sukses atau error.

#### Parameter yang Diterima (Body)

| Parameter                                  | Lokasi | Tipe     | Wajib  | Default      | Validasi / Keterangan                                                                           |
| :----------------------------------------- | :----- | :------- | :----- | :----------- | :---------------------------------------------------------------------------------------------- |
| `id`                                       | Body   | `int`    | **Ya** | —            | ID produk aktif yang akan diperbarui.                                                           |
| `name`                                     | Body   | `string` | **Ya** | —            | Nama produk baru (tidak boleh kosong).                                                          |
| `description`                              | Body   | `string` | Tidak  | `""`         | Deskripsi produk baru.                                                                          |
| `stock`                                    | Body   | `int`    | **Ya** | —            | Jumlah stok baru.                                                                               |
| `sellingPrice` _(alias `selling_price`)_   | Body   | `int`    | **Ya** | —            | Harga jual baru.                                                                                |
| `purchasePrice` _(alias `purchase_price`)_ | Body   | `int`    | **Ya** | —            | Harga beli baru.                                                                                |
| `imageUrl` _(alias `image_url`)_           | Body   | `string` | Tidak  | `""`         | URL gambar baru (otomatis diisi `simobile/assets/product/{id}.jpg` jika `base_64` dikirim).     |
| `urlType` _(alias `url_type`)_             | Body   | `string` | Tidak  | `"external"` | Hanya menerima `"local"` atau `"external"` (otomatis menjadi `"local"` jika `base_64` dikirim). |
| `base_64`                                  | Body   | `string` | Tidak  | —            | Opsional. Gambar base64 (maks. 5 MB) yang disimpan ke `simobile/assets/product/{id}.jpg`.       |
| `kategori` _(alias `category_id`)_         | Body   | `int`    | **Ya** | —            | ID kategori valid dari tabel `categories`.                                                      |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/update_product.php" \
  -H "Content-Type: application/json" \
  -d '{
    "id": 1,
    "name": "Indomie Mie Goreng Jumbo",
    "description": "Mie instan goreng porsi jumbo.",
    "stock": 40,
    "selling_price": 4500,
    "purchase_price": 3600,
    "image_url": "assets/images/indomie-jumbo.jpg",
    "url_type": "local",
    "category_id": 1
  }'
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
const payload = {
  id: 1,
  name: "Indomie Mie Goreng Jumbo",
  description: "Mie instan goreng porsi jumbo.",
  stock: 40,
  selling_price: 4500,
  purchase_price: 3600,
  image_url: "assets/images/indomie-jumbo.jpg",
  url_type: "local",
  category_id: 1,
};

this.http.post<any>(`${this.baseUrl}/update_product.php`, payload).subscribe((res) => {
  if (res.result === "success") {
    alert(res.message);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Produk berhasil diperbarui"
}
```

**Validasi Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Field id, name, stock, selling_price, purchase_price, dan category_id wajib diisi"
}
```

**Produk Tidak Ditemukan / Sudah Dihapus — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "Produk tidak ditemukan"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal memperbarui data: <detail error>"
}
```

---

### 6.4 `delete_product.php` — Hapus Produk (Soft Delete)

Menandai produk sebagai terhapus (`is_deleted = 1`) sehingga disembunyikan dari daftar produk aktif, namun baris datanya tetap tersimpan di database untuk menjaga integritas data transaksi.

- **URL**: `POST {BASE_URL}/delete_product.php` _(juga mendukung `DELETE` dan query string `?id=...`)_
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`, atau Query String
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Mencari nilai `id` secara berurutan dari:
   1. `$_POST['id']`
   2. JSON body (`php://input`)
   3. Query string `$_GET['id']`
2. Jika `id` tidak ditemukan -> mengembalikan HTTP `400`.
3. Menjalankan prepared statement soft delete:
   ```sql
   UPDATE products SET isDeleted = 1 WHERE id = ? AND isDeleted = 0
   ```
   dengan tipe binding `"i"`.
4. Memeriksa `$stmt->affected_rows`:
   - Jika `> 0` -> produk berhasil ditandai terhapus (HTTP `200`).
   - Jika `0` -> produk tidak ada atau sebelumnya sudah berstatus `is_deleted = 1` (HTTP `404`).

#### Parameter yang Diterima

| Parameter | Lokasi                                      | Tipe  | Wajib  | Keterangan                                |
| :-------- | :------------------------------------------ | :---- | :----- | :---------------------------------------- |
| `id`      | Body (`$_POST` / JSON) atau Query (`$_GET`) | `int` | **Ya** | ID produk aktif yang akan di-soft-delete. |

#### Contoh Penggunaan

**Menggunakan `curl` (POST JSON):**

```bash
curl -X POST "http://localhost/web_service/delete_product.php" \
  -H "Content-Type: application/json" \
  -d '{ "id": 14 }'
```

**Menggunakan `curl` (POST Form Data):**

```bash
curl -X POST "http://localhost/web_service/delete_product.php" \
  -d "id=14"
```

**Menggunakan `curl` (DELETE via Query String):**

```bash
curl -X DELETE "http://localhost/web_service/delete_product.php?id=14"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http.post<any>(`${this.baseUrl}/delete_product.php`, { id: 14 }).subscribe((res) => {
  if (res.result === "success") {
    alert(res.message);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Produk berhasil dihapus"
}
```

**Parameter `id` Kosong — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Field id wajib diisi"
}
```

**Produk Tidak Ditemukan atau Sudah Dihapus — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "Produk tidak ditemukan atau sudah dihapus"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal menghapus data: <detail error>"
}
```

---

### 6.5 `add_transaction.php` — Tambah Transaksi Baru

Membuat transaksi penjualan baru pada tabel `transactions`, menyimpan seluruh detail item ke `transaction_products` beserta _snapshot_ harga beli & harga jual saat transaksi, serta mengurangi stok pada tabel `products` secara atomik dalam satu transaksi database.

- **URL**: `POST {BASE_URL}/add_transaction.php`
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. **Parsing Input & Normalisasi `items` (`parseItems()`)**:
   - Membaca payload dari `$_POST` dengan fallback JSON body dari `php://input`.
   - Memvalidasi `user_id` (wajib angka bulat positif) dan `tanggal` opsional (dikonversi via `DateTime` ke format `Y-m-d H:i:s`; bila kosong memakai `NOW()` di database).
   - Fungsi `parseItems($rawItems, $rawQuantities)` menormalisasi berbagai format `items` menjadi associative array `[product_id => total_quantity]`:
     - **String dipisahkan koma**: `"1,2,3"` atau `"1, 1, 2"` (jika `quantities` tidak dikirim, setiap kemunculan ID bernilai `quantity = 1`).
     - **Array ID**: `[1, 2, 3]` atau `items[]=1&items[]=2` (dapat dipasangkan dengan `quantities`).
     - **Array of objects**: `[{"product_id": 1, "quantity": 5}, {"id": 4, "quantity": 2}]` (menerima key `product_id` maupun `id`; jika `quantity` tidak diisi, default `1`).
     - **JSON string di `$_POST`**: `'[{"product_id":1,"quantity":5}]'` atau `'[1,2,3]'` otomatis di-`json_decode`.
   - Jika terdapat `product_id` duplikat (misalnya `"1,1,4"` atau dua objek dengan `product_id: 1`), jumlah `quantity`-nya otomatis dijumlahkan agar tidak melanggar `PRIMARY KEY (transaction_id, product_id)`.
2. **Transaksi Database Atomik (`begin_transaction` -> `commit` / `rollback`)**:
   - **Validasi User**: mengecek `SELECT id FROM users WHERE id = ?`. Jika tidak ada -> rollback & HTTP `404`.
   - **Kunci & Validasi Produk**: untuk setiap item, menjalankan `SELECT id, name, stock, purchase_price, selling_price, is_deleted FROM products WHERE id = ? FOR UPDATE`:
     - Jika produk tidak ada atau `is_deleted = 1` -> rollback & HTTP `404`.
     - Jika `stock < quantity` -> rollback & HTTP `400`.
     - Menghitung `subtotal = selling_price * quantity` dan mengakumulasi `total_transaksi` di sisi server (mencegah manipulasi harga dari client).
   - **Simpan Header Transaksi**: `INSERT INTO transactions (user_id, tanggal, total_transaksi) VALUES (...)` dan mengambil `$transactionId = $conn->insert_id`.
   - **Simpan Detail & Kurangi Stok**: untuk setiap item, menjalankan `INSERT INTO transaction_products (...)` (binding `"iiiiii"`) dan `UPDATE products SET stock = stock - ? WHERE id = ?` (binding `"ii"`).
   - **Commit**: memanggil `$conn->commit()` dan mengembalikan detail transaksi lengkap beserta `items`. Jika terjadi exception SQL di tengah proses, seluruh perubahan otomatis di-`$conn->rollback()`.

#### Parameter yang Diterima (Body)

| Parameter                              | Lokasi | Tipe                | Wajib  | Default      | Validasi / Keterangan                                                                                                                                                                      |
| :------------------------------------- | :----- | :------------------ | :----- | :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user_id`                              | Body   | `int`               | **Ya** | —            | Angka bulat positif, harus terdaftar di tabel `users`.                                                                                                                                     |
| `items`                                | Body   | `array` \| `string` | **Ya** | —            | Minimal 1 produk. Mendukung string koma (`"1,2,3"`), array ID (`[1,2,3]`), array of objects (`[{"product_id":1,"quantity":5}]` / `[{"id":1,"quantity":5}]`), atau JSON string.             |
| `quantities`                           | Body   | `array` \| `string` | Tidak  | `1` per item | Opsional saat `items` berupa daftar ID (`"1,2,3"` atau `[1,2,3]`). Bisa berupa string koma (`"5,2,1"`) atau array (`[5,2,1]`). Jumlah elemen harus sama dengan `items` dan tiap nilai > 0. |
| `tanggal`                              | Body   | `string`            | Tidak  | `NOW()`      | Opsional, format `YYYY-MM-DD HH:MM:SS` atau ISO 8601 (`2026-12-02T21:30:00`).                                                                                                              |
| `is_completed` _(alias `isCompleted`)_ | Body   | `int` \| `bool`     | Tidak  | `0`          | Status selesai transaksi (`0`/`false` atau `1`/`true`).                                                                                                                                    |

#### Contoh Penggunaan

**1. Format String Dipisahkan Koma (`curl` Form Data):**

```bash
# Membeli produk ID 1, 2, dan 4 masing-masing 1 pcs
curl -X POST "http://localhost/web_service/add_transaction.php" \
  -d "user_id=1" \
  -d "items=1,2,4"

# Dengan quantities terpisah (ID 1 qty 5, ID 4 qty 2)
curl -X POST "http://localhost/web_service/add_transaction.php" \
  -d "user_id=1" \
  -d "items=1,4" \
  -d "quantities=5,2"
```

**2. Format Array ID (`curl` JSON):**

```bash
curl -X POST "http://localhost/web_service/add_transaction.php" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "items": [1, 4],
    "quantities": [5, 2]
  }'
```

**3. Format Array of Objects (`curl` JSON):**

```bash
curl -X POST "http://localhost/web_service/add_transaction.php" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "items": [
      { "product_id": 1, "quantity": 5 },
      { "product_id": 4, "quantity": 2 }
    ]
  }'
```

**4. Menggunakan Angular / Ionic `HttpClient`:**

```typescript
// Cara A: menggunakan array of objects (cocok dengan keranjang belanja)
const payload = {
  user_id: 1,
  items: [
    { product_id: 1, quantity: 5 },
    { product_id: 4, quantity: 2 },
  ],
};

// Cara B: menggunakan string dipisahkan koma
// const payload = { user_id: 1, items: '1,2,4' };

this.http.post<any>(`${this.baseUrl}/add_transaction.php`, payload).subscribe((res) => {
  if (res.result === "success") {
    console.log("Transaksi tersimpan:", res.data);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Transaksi berhasil disimpan",
  "data": {
    "id": 16,
    "user_id": 1,
    "tanggal": "2026-12-02 21:35:00",
    "total_transaksi": 24500,
    "is_completed": true,
    "items": [
      {
        "product_id": 1,
        "name": "Indomie Mie Goreng",
        "purchase_price": 2800,
        "selling_price": 3500,
        "quantity": 5,
        "subtotal": 17500
      },
      {
        "product_id": 4,
        "name": "Air Mineral Aqua 600ml",
        "purchase_price": 2500,
        "selling_price": 3500,
        "quantity": 2,
        "subtotal": 7000
      }
    ]
  }
}
```

**Validasi Gagal (Input Tidak Valid / Stok Tidak Cukup) — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Stok produk 'Biskuit Roma Kelapa' tidak mencukupi (tersedia: 0, diminta: 1)"
}
```

```json
{
  "result": "error",
  "message": "Jumlah elemen quantities harus sama dengan jumlah elemen items"
}
```

**User atau Produk Tidak Ditemukan / Produk Sudah Dihapus — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "Produk dengan ID 99 tidak ditemukan atau sudah dihapus"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal menyimpan transaksi: <detail error>"
}
```

---

### 6.6 `get_transaction.php` — Ambil Data Transaksi

Mengambil daftar riwayat transaksi beserta `username` kasir, perhitungan `total_profit`, dan array detail `items` (lengkap dengan nama produk, gambar, kategori, snapshot harga beli/jual, quantity, subtotal, dan profit per item).

- **URL**: `GET {BASE_URL}/get_transaction.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. **Validasi Parameter Filter (`$_GET`)**:
   - Memvalidasi setiap query parameter opsional yang dikirim (`id`, `user_id`, `today`, `date`, `month`, `year`, `start_date`, `end_date`). Jika format tidak valid (misalnya `month=13` atau `date=2026/10/08`), server langsung mengembalikan HTTP `400`.
2. **Query 1 — Ambil Header Transaksi**:
   ```sql
   SELECT t.id, t.user_id, u.username, t.tanggal, t.total_transaksi, t.is_completed
   FROM transactions t
   INNER JOIN users u ON t.user_id = u.id
   [WHERE <filter dinamis>]
   ORDER BY t.tanggal DESC, t.id DESC
   ```
   Hasil disimpan ke associative map `$transactionsById[$txId]` dan seluruh ID transaksi dikumpulkan ke `$transactionIds`.
3. **Query 2 — Ambil Detail Item Secara Batch (Bebas N+1 Query)**:
   - Jika terdapat minimal 1 transaksi yang cocok, server menjalankan **1 query tunggal** dengan `WHERE tp.transaction_id IN (?, ?, ...)` yang melakukan `INNER JOIN` ke `products` dan `categories`.
   - Setiap item tetap dapat dibaca meskipun produknya sudah di-soft-delete (`is_deleted = true`), karena `products` tidak di-filter `is_deleted = 0` pada riwayat transaksi.
   - Menghitung `profit = (selling_price - purchase_price) * quantity` per baris dan menjumlahkannya ke `total_profit` pada header transaksi terkait.
4. **Output JSON**:
   - Mengembalikan `array_values($transactionsById)` sebagai JSON array terurut dari transaksi terbaru ke terlama (atau `[]` jika tidak ada data yang cocok).

#### Parameter yang Diterima (Query String)

Semua parameter bersifat **opsional** dan dapat dikombinasikan:

| Parameter      | Lokasi          | Tipe                 | Wajib | Validasi / Keterangan                                                                                                                            |
| :------------- | :-------------- | :------------------- | :---- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`           | Query (`$_GET`) | `int`                | Tidak | Ambil transaksi spesifik berdasarkan ID transaksi (angka bulat positif).                                                                         |
| `user_id`      | Query (`$_GET`) | `int`                | Tidak | Filter transaksi berdasarkan ID user/kasir (angka bulat positif).                                                                                |
| `today`        | Query (`$_GET`) | `1` \| `true`        | Tidak | Jika `1` atau `true`, hanya mengambil transaksi hari ini (`DATE(t.tanggal) = CURDATE()`).                                                        |
| `date`         | Query (`$_GET`) | `string`             | Tidak | Filter transaksi pada tanggal tertentu, format wajib `YYYY-MM-DD` (contoh: `2026-10-08`).                                                        |
| `month`        | Query (`$_GET`) | `int`                | Tidak | Filter bulan transaksi, angka `1`–`12` _(catatan: berbeda dengan `Date.getMonth()` di JS yang mulai dari 0, jadi di Angular kirim `month + 1`)_. |
| `year`         | Query (`$_GET`) | `int`                | Tidak | Filter tahun transaksi (`1970`–`2100`, contoh: `2026`).                                                                                          |
| `start_date`   | Query (`$_GET`) | `string`             | Tidak | Batas tanggal awal inklusif (`DATE(t.tanggal) >= start_date`), format `YYYY-MM-DD`.                                                              |
| `end_date`     | Query (`$_GET`) | `string`             | Tidak | Batas tanggal akhir inklusif (`DATE(t.tanggal) <= end_date`), format `YYYY-MM-DD`.                                                               |
| `is_completed` | Query (`$_GET`) | `0` \| `1` \| `bool` | Tidak | Filter status selesai transaksi (`0`/`false` atau `1`/`true`).                                                                                   |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# 1. Ambil semua riwayat transaksi (terbaru ke terlama)
curl -X GET "http://localhost/web_service/get_transaction.php"

# 2. Ambil detail 1 transaksi berdasarkan ID
curl -X GET "http://localhost/web_service/get_transaction.php?id=1"

# 3. Ambil transaksi hari ini
curl -X GET "http://localhost/web_service/get_transaction.php?today=1"

# 4. Filter transaksi bulan Oktober 2026
curl -X GET "http://localhost/web_service/get_transaction.php?month=10&year=2026"

# 5. Filter berdasarkan rentang tanggal dan user tertentu
curl -X GET "http://localhost/web_service/get_transaction.php?user_id=1&start_date=2026-10-01&end_date=2026-10-08"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
// Ambil transaksi hari ini
this.http.get<any[]>(`${this.baseUrl}/get_transaction.php`, {
  params: { today: '1' }
}).subscribe(transactions => {
  console.log(transactions);
});

// Filter berdasarkan bulan (0-based di JS -> +1 untuk API) dan tahun
getTransactionFiltered(filterMonthZeroBased: number, filterYear: number) {
  return this.http.get<any[]>(`${this.baseUrl}/get_transaction.php`, {
    params: {
      month: String(filterMonthZeroBased + 1),
      year: String(filterYear)
    }
  });
}
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
[
  {
    "id": 1,
    "user_id": 1,
    "username": "admin",
    "tanggal": "2025-08-17 07:15:00",
    "total_transaksi": 24500,
    "is_completed": true,
    "total_profit": 5500,
    "items": [
      {
        "product_id": 1,
        "product_name": "Indomie Mie Goreng",
        "image_url": "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full//93/MTA-2583228/indomie_indomie-goreng-mie-instan--85g--_full02.jpg",
        "url_type": "external",
        "category_id": 1,
        "category_name": "Makanan",
        "is_deleted": false,
        "purchase_price": 2800,
        "selling_price": 3500,
        "quantity": 5,
        "subtotal": 17500,
        "profit": 3500
      },
      {
        "product_id": 4,
        "product_name": "Air Mineral Aqua 600ml",
        "image_url": "https://images.tokopedia.net/img/cache/700/VqbcmM/2022/9/16/f48cdf3a-697f-4b5e-aee1-02eb4690de0f.jpg.webp",
        "url_type": "external",
        "category_id": 2,
        "category_name": "Minuman",
        "is_deleted": false,
        "purchase_price": 2500,
        "selling_price": 3500,
        "quantity": 2,
        "subtotal": 7000,
        "profit": 2000
      }
    ]
  }
]
```

> Jika tidak ada transaksi yang cocok dengan filter, respons tetap HTTP `200 OK` dengan body `[]`.

**Penjelasan Field Output:**

| Field                    | Tipe JSON               | Keterangan                                                           |
| :----------------------- | :---------------------- | :------------------------------------------------------------------- |
| `id`                     | `number`                | ID unik transaksi                                                    |
| `user_id`                | `number`                | ID kasir/user pencatat transaksi                                     |
| `username`               | `string`                | Username user hasil `JOIN` tabel `users`                             |
| `tanggal`                | `string`                | Tanggal & waktu transaksi (`YYYY-MM-DD HH:MM:SS`)                    |
| `total_transaksi`        | `number`                | Total nominal transaksi                                              |
| `is_completed`           | `boolean`               | Status selesai transaksi (`false` = belum selesai, `true` = selesai) |
| `total_profit`           | `number`                | Total keuntungan transaksi (jumlah `profit` seluruh `items`)         |
| `items`                  | `array`                 | Daftar produk yang dibeli dalam transaksi ini                        |
| `items[].product_id`     | `number`                | ID produk                                                            |
| `items[].product_name`   | `string`                | Nama produk                                                          |
| `items[].image_url`      | `string \| null`        | URL atau path lokal gambar produk                                    |
| `items[].url_type`       | `"local" \| "external"` | Tipe sumber gambar                                                   |
| `items[].category_id`    | `number`                | ID kategori produk                                                   |
| `items[].category_name`  | `string`                | Nama kategori produk                                                 |
| `items[].is_deleted`     | `boolean`               | Status soft delete produk saat ini                                   |
| `items[].purchase_price` | `number`                | Snapshot harga beli saat transaksi terjadi                           |
| `items[].selling_price`  | `number`                | Snapshot harga jual saat transaksi terjadi                           |
| `items[].quantity`       | `number`                | Jumlah barang yang dibeli                                            |
| `items[].subtotal`       | `number`                | `selling_price * quantity`                                           |
| `items[].profit`         | `number`                | `(selling_price - purchase_price) * quantity`                        |

**Validasi Filter Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Parameter month harus berupa angka 1 sampai 12"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengambil data transaksi: <detail error>"
}
```

---

### 6.7 `register.php` — Registrasi User Baru

Mendaftarkan akun user baru ke tabel `users` dengan password yang otomatis di-hash menggunakan `password_hash($password, PASSWORD_DEFAULT)`.

- **URL**: `POST {BASE_URL}/register.php`
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` dengan fallback JSON body dari `php://input`.
2. Memvalidasi input:
   - `username` dan `password` wajib diisi.
   - Panjang `username` harus `3`–`100` karakter (setelah `trim`).
   - Panjang `password` minimal `6` karakter (tidak di-`trim` agar spasi di password tetap valid).
   - `url_type` harus `'local'` atau `'external'` (default `'external'`).
   - Jika gagal validasi -> HTTP `400`.
3. Mengecek keunikan username melalui `SELECT id FROM users WHERE username = ? LIMIT 1`. Jika sudah terdaftar -> HTTP `409 Conflict` (`"Username sudah digunakan"`).
4. Meng-hash password dengan `password_hash($password, PASSWORD_DEFAULT)` lalu menyimpan data user baru dengan prepared statement:
   ```sql
   INSERT INTO users (username, password, profile_picture, url_type)
   VALUES (?, ?, ?, ?)
   ```
   dengan tipe binding `"ssss"`.
5. Mengembalikan data profil user yang baru terdaftar **tanpa** menyertakan field `password`. Jika terjadi _race condition_ duplikat key MySQL (kode error `1062`), juga ditangani dengan HTTP `409`.

#### Parameter yang Diterima (Body)

| Parameter         | Lokasi | Tipe     | Wajib  | Default      | Validasi / Keterangan                                 |
| :---------------- | :----- | :------- | :----- | :----------- | :---------------------------------------------------- |
| `username`        | Body   | `string` | **Ya** | —            | Unik, panjang `3`–`100` karakter.                     |
| `password`        | Body   | `string` | **Ya** | —            | Minimal `6` karakter (akan di-hash sebelum disimpan). |
| `profile_picture` | Body   | `string` | Tidak  | `""`         | URL foto profil eksternal atau path file lokal.       |
| `url_type`        | Body   | `string` | Tidak  | `"external"` | Hanya menerima `"local"` atau `"external"`.           |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/register.php" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "kasir1",
    "password": "password123",
    "profile_picture": "https://example.com/avatar.jpg",
    "url_type": "external"
  }'
```

**Menggunakan `curl` (Form URL-Encoded):**

```bash
curl -X POST "http://localhost/web_service/register.php" \
  -d "username=kasir1" \
  -d "password=password123"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
const payload = {
  username: "kasir1",
  password: "password123",
  profile_picture: "",
  url_type: "external",
};

this.http.post<any>(`${this.baseUrl}/register.php`, payload).subscribe({
  next: (res) => {
    if (res.result === "success") {
      console.log("User terdaftar:", res.data);
    }
  },
  error: (err) => {
    alert(err.error?.message || "Registrasi gagal");
  },
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Registrasi berhasil",
  "data": {
    "id": 2,
    "username": "kasir1",
    "profile_picture": "https://example.com/avatar.jpg",
    "url_type": "external"
  }
}
```

**Validasi Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Password minimal terdiri dari 6 karakter"
}
```

**Username Sudah Terdaftar — HTTP `409 Conflict`:**

```json
{
  "result": "error",
  "message": "Username sudah digunakan"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal melakukan registrasi: <detail error>"
}
```

---

### 6.8 `login.php` — Login User

Memverifikasi kredensial `username` dan `password` user terhadap hash password yang tersimpan di tabel `users`.

- **URL**: `POST {BASE_URL}/login.php`
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` dengan fallback JSON body dari `php://input`.
2. Memvalidasi `username` dan `password` wajib diisi; jika kosong -> HTTP `400`.
3. Mengambil data user berdasarkan `username`:
   ```sql
   SELECT id, username, password, profile_picture, url_type
   FROM users
   WHERE username = ?
   LIMIT 1
   ```
4. Memverifikasi kecocokan password menggunakan `password_verify($password, $user['password'])`.
   - Jika user tidak ditemukan **atau** password tidak cocok -> mengembalikan HTTP `401 Unauthorized` dengan pesan generik `"Username atau password salah"` (agar tidak membocorkan apakah username terdaftar).
5. Jika cocok -> mengembalikan HTTP `200 OK` berisi data profil user (`id`, `username`, `profile_picture`, `url_type`) **tanpa** field `password`.

#### Parameter yang Diterima (Body)

| Parameter  | Lokasi | Tipe     | Wajib  | Keterangan                                                                               |
| :--------- | :----- | :------- | :----- | :--------------------------------------------------------------------------------------- |
| `username` | Body   | `string` | **Ya** | Username akun (contoh akun seed: `admin`).                                               |
| `password` | Body   | `string` | **Ya** | Password plain text yang akan diverifikasi terhadap hash (contoh akun seed: `admin123`). |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/login.php" \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin",
    "password": "admin123"
  }'
```

**Menggunakan `curl` (Form URL-Encoded):**

```bash
curl -X POST "http://localhost/web_service/login.php" \
  -d "username=admin" \
  -d "password=admin123"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http
  .post<any>(`${this.baseUrl}/login.php`, {
    username: this.username,
    password: this.password,
  })
  .subscribe({
    next: (res) => {
      if (res.result === "success") {
        // Simpan data user aktif (res.data)
        console.log("Login sukses:", res.data);
      }
    },
    error: (err) => {
      alert(err.error?.message || "Login gagal");
    },
  });
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Login berhasil",
  "data": {
    "id": 1,
    "username": "admin",
    "profile_picture": "https://images.alodokter.com/dk0z4ums3/image/upload/v1661753020/attached_image/inilah-cara-merawat-anak-kucing-yang-tepat.jpg",
    "url_type": "external"
  }
}
```

**Field Kosong — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Field username dan password wajib diisi"
}
```

**Kredensial Salah — HTTP `401 Unauthorized`:**

```json
{
  "result": "error",
  "message": "Username atau password salah"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal melakukan login: <detail error>"
}
```

---

### 6.9 `get_dashboard.php` — Ringkasan Dashboard

Mengambil seluruh data agregasi untuk halaman Dashboard dalam satu panggilan API: pendapatan hari ini, keuntungan hari ini, jumlah transaksi hari ini, total item terjual hari ini, produk terlaris hari ini, jumlah produk aktif (`is_deleted = 0`), dan produk terlaris sepanjang waktu (_all time_).

- **URL**: `GET {BASE_URL}/get_dashboard.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Memvalidasi parameter query opsional:
   - `date` (format `YYYY-MM-DD`, default `CURDATE()` di MySQL).
   - `user_id` (angka bulat positif, opsional untuk memfilter metrik penjualan per kasir/user).
   - Jika tidak valid -> HTTP `400`.
2. Menjalankan 5 query agregasi terstruktur (menggunakan _prepared statement_ dan kompatibel dengan mode SQL `ONLY_FULL_GROUP_BY`):
   1. **Pendapatan & Jumlah Transaksi Hari Ini**: `SUM(total_transaksi)` dan `COUNT(*)` pada `transactions`.
   2. **Keuntungan & Jumlah Item Terjual Hari Ini**: `SUM((selling_price - purchase_price) * quantity)` dan `SUM(quantity)` pada `transaction_products` yang di-`JOIN` ke `transactions`.
   3. **Produk Terlaris Hari Ini**: mengelompokkan `SUM(tp.quantity)` per produk (`JOIN products` & `categories`), diurutkan `ORDER BY total_qty DESC, p.id ASC LIMIT 1`. Jika tidak ada penjualan, `adaTodaysBestSeller = false`, `todaysBestSellerProduct = null`, `todaysBestSellerQty = 0`.
   4. **Jumlah Produk Aktif**: `COUNT(*)` pada `products WHERE is_deleted = 0`.
   5. **Produk Terlaris Sepanjang Waktu**: agregasi `SUM(tp.quantity)` per produk lintas seluruh transaksi (`ORDER BY total_qty DESC, p.id ASC LIMIT 1`). Jika belum ada penjualan sama sekali, `adaAllTimeBestSeller = false`, `bestSellerProduct = null`, `bestSellerQty = 0`.
3. Mengembalikan JSON object dengan nama properti _camelCase_ yang langsung cocok dengan properti `DashboardPage` di Angular/Ionic, sedangkan objek produk di dalam `todaysBestSellerProduct` dan `bestSellerProduct` memakai format standar `get_product.php`.

#### Parameter yang Diterima (Query String)

| Parameter | Lokasi          | Tipe     | Wajib | Default     | Validasi / Keterangan                                                                                                                                          |
| :-------- | :-------------- | :------- | :---- | :---------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `date`    | Query (`$_GET`) | `string` | Tidak | `CURDATE()` | Tanggal acuan untuk metrik "hari ini", format `YYYY-MM-DD` (sangat berguna untuk testing dengan data seed, misalnya `?date=2026-10-08`).                       |
| `user_id` | Query (`$_GET`) | `int`    | Tidak | —           | Jika diisi, seluruh metrik transaksi & best seller difilter khusus transaksi milik user tersebut (`numOfProducts` tetap menghitung seluruh produk aktif toko). |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# 1. Ambil ringkasan dashboard hari ini (tanggal server MySQL)
curl -X GET "http://localhost/web_service/get_dashboard.php"

# 2. Ambil ringkasan dashboard untuk tanggal tertentu (testing data seed)
curl -X GET "http://localhost/web_service/get_dashboard.php?date=2026-10-08"

# 3. Filter khusus transaksi user ID 1
curl -X GET "http://localhost/web_service/get_dashboard.php?user_id=1"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http.get<any>(`${this.baseUrl}/get_dashboard.php`).subscribe((res) => {
  this.todaysRevenue = res.todaysRevenue;
  this.todaysProfit = res.todaysProfit;
  this.todaysTransactionNumber = res.todaysTransactionNumber;
  this.todaysBestSellerProduct = res.todaysBestSellerProduct;
  this.todaysBestSellerQty = res.todaysBestSellerQty;
  this.numOfProducts = res.numOfProducts;
  this.bestSellerProduct = res.bestSellerProduct;
  this.bestSellerQty = res.bestSellerQty;
  this.adaTodaysBestSeller = res.adaTodaysBestSeller;
  this.adaAllTimeBestSeller = res.adaAllTimeBestSeller;
});
```

#### Output yang Dihasilkan

**Sukses (Ada Penjualan Hari Ini & All Time) — HTTP `200 OK`:**

```json
{
  "todaysRevenue": 76500,
  "todaysProfit": 15500,
  "todaysTransactionNumber": 3,
  "todaysItemsSold": 16,
  "todaysBestSellerProduct": {
    "id": 11,
    "name": "Buku Tulis Sinar Dunia 38 Lembar",
    "description": "Satu buah buku tulis anak sekolah isi 38 lembar bergaris.",
    "stock": 40,
    "selling_price": 4500,
    "purchase_price": 3500,
    "image_url": "https://siplah.blibli.com/data/images/SSFD-0001-00017/5a461ff5-3fe7-4a50-b4d0-3defcccc737d.jpg",
    "url_type": "external",
    "category_id": 5,
    "category_name": "Alat Tulis",
    "is_deleted": false
  },
  "todaysBestSellerQty": 10,
  "numOfProducts": 14,
  "bestSellerProduct": {
    "id": 1,
    "name": "Indomie Mie Goreng",
    "description": "Mie instan goreng Indonesia.",
    "stock": 45,
    "selling_price": 3500,
    "purchase_price": 2800,
    "image_url": "https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full//93/MTA-2583228/indomie_indomie-goreng-mie-instan--85g--_full02.jpg",
    "url_type": "external",
    "category_id": 1,
    "category_name": "Makanan",
    "is_deleted": false
  },
  "bestSellerQty": 15,
  "adaTodaysBestSeller": true,
  "adaAllTimeBestSeller": true
}
```

**Sukses (Belum Ada Penjualan Hari Ini) — HTTP `200 OK`:**

```json
{
  "todaysRevenue": 0,
  "todaysProfit": 0,
  "todaysTransactionNumber": 0,
  "todaysItemsSold": 0,
  "todaysBestSellerProduct": null,
  "todaysBestSellerQty": 0,
  "numOfProducts": 14,
  "bestSellerProduct": { "...": "..." },
  "bestSellerQty": 15,
  "adaTodaysBestSeller": false,
  "adaAllTimeBestSeller": true
}
```

**Penjelasan Field Output:**

| Field                     | Tipe JSON        | Keterangan                                                                                              |
| :------------------------ | :--------------- | :------------------------------------------------------------------------------------------------------ |
| `todaysRevenue`           | `number`         | Total pendapatan hari ini (`SUM(total_transaksi)`)                                                      |
| `todaysProfit`            | `number`         | Total keuntungan hari ini (`SUM((selling_price - purchase_price) * quantity)`)                          |
| `todaysTransactionNumber` | `number`         | Jumlah transaksi hari ini                                                                               |
| `todaysItemsSold`         | `number`         | Total kuantitas item terjual hari ini (`SUM(quantity)`)                                                 |
| `todaysBestSellerProduct` | `object \| null` | Objek produk terlaris hari ini (format sama seperti `get_product.php`, `null` jika belum ada penjualan) |
| `todaysBestSellerQty`     | `number`         | Total jumlah terjual dari produk terlaris hari ini                                                      |
| `numOfProducts`           | `number`         | Jumlah produk aktif di toko (`is_deleted = 0`)                                                          |
| `bestSellerProduct`       | `object \| null` | Objek produk terlaris sepanjang waktu (`null` jika belum ada penjualan)                                 |
| `bestSellerQty`           | `number`         | Total jumlah terjual dari produk terlaris sepanjang waktu                                               |
| `adaTodaysBestSeller`     | `boolean`        | `true` jika ada produk terlaris hari ini, `false` jika belum ada                                        |
| `adaAllTimeBestSeller`    | `boolean`        | `true` jika ada produk terlaris sepanjang waktu, `false` jika belum ada                                 |

**Validasi Filter Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Parameter date harus berformat YYYY-MM-DD"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengambil data dashboard: <detail error>"
}
```

---

### 6.10 `get_location.php` — Ambil Data Lokasi

Mengambil daftar lokasi toko dari tabel `location` beserta koordinat geografis (`latitude`, `longitude`) dan jam operasional (`open_time`, `close_time`).

- **URL**: `GET {BASE_URL}/get_location.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Memvalidasi parameter query opsional:
   - `id`: angka bulat positif -> menambah filter `id = ?`.
   - `search`: teks pencarian -> menambah filter `(name LIKE ? OR address LIKE ?)`.
2. Menjalankan query `SELECT id, name, address, latitude, longitude, open_time, close_time FROM location [WHERE ...] ORDER BY id ASC` dengan _prepared statement_.
3. Melakukan casting `id` ke `int`, serta `latitude` dan `longitude` ke `float` agar langsung bisa dipakai oleh komponen peta di Ionic.
4. Mengembalikan JSON array (atau `[]` jika tidak ada data yang cocok).

#### Parameter yang Diterima (Query String)

| Parameter | Lokasi          | Tipe     | Wajib | Keterangan                                                  |
| :-------- | :-------------- | :------- | :---- | :---------------------------------------------------------- |
| `id`      | Query (`$_GET`) | `int`    | Tidak | Ambil lokasi spesifik berdasarkan ID (angka bulat positif). |
| `search`  | Query (`$_GET`) | `string` | Tidak | Pencarian parsial pada `name` atau `address`.               |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# Ambil semua lokasi
curl -X GET "http://localhost/web_service/get_location.php"

# Ambil lokasi berdasarkan ID
curl -X GET "http://localhost/web_service/get_location.php?id=1"

# Cari lokasi berdasarkan nama atau alamat
curl -X GET "http://localhost/web_service/get_location.php?search=surabaya"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http.get<any[]>(`${this.baseUrl}/get_location.php`).subscribe((locations) => {
  console.log(locations);
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
[
  {
    "id": 1,
    "name": "Toko Utama Rungkut",
    "address": "Jl. Raya Kalirungkut No. 10, Surabaya",
    "latitude": -7.320456,
    "longitude": 112.768123,
    "open_time": "08:00:00",
    "close_time": "21:00:00"
  }
]
```

**Parameter `id` Tidak Valid — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Parameter id harus berupa angka bulat positif"
}
```

---

### 6.11 `add_location.php` — Tambah Lokasi Baru

Menambahkan satu data lokasi toko baru ke tabel `location`.

- **URL**: `POST {BASE_URL}/add_location.php`
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca input dari `$_POST` dengan fallback JSON body dari `php://input`.
2. Memvalidasi seluruh field wajib:
   - `name` dan `address` tidak boleh kosong.
   - `latitude` berupa angka valid dalam rentang `-90` s.d. `90`.
   - `longitude` berupa angka valid dalam rentang `-180` s.d. `180`.
   - `open_time` dan `close_time` dinormalisasi oleh fungsi `normalizeTime()` — menerima format `HH:MM` (mis. `08:00`) maupun `HH:MM:SS` (mis. `08:00:00`) lalu disimpan sebagai `HH:MM:SS`.
3. Menyimpan data dengan prepared statement `INSERT INTO location (name, address, latitude, longitude, open_time, close_time) VALUES (?, ?, ?, ?, ?, ?)` (binding `"ssddss"`).
4. Mengembalikan HTTP `200 OK` berisi objek `data` lokasi yang baru disimpan lengkap dengan `id`.

#### Parameter yang Diterima (Body)

| Parameter    | Lokasi | Tipe     | Wajib  | Validasi / Keterangan                                       |
| :----------- | :----- | :------- | :----- | :---------------------------------------------------------- |
| `name`       | Body   | `string` | **Ya** | Nama lokasi/cabang toko (tidak boleh kosong).               |
| `address`    | Body   | `string` | **Ya** | Alamat lengkap toko (tidak boleh kosong).                   |
| `latitude`   | Body   | `float`  | **Ya** | Koordinat lintang (`-90` sampai `90`).                      |
| `longitude`  | Body   | `float`  | **Ya** | Koordinat bujur (`-180` sampai `180`).                      |
| `open_time`  | Body   | `string` | **Ya** | Jam buka format `HH:MM` atau `HH:MM:SS` (contoh: `08:00`).  |
| `close_time` | Body   | `string` | **Ya** | Jam tutup format `HH:MM` atau `HH:MM:SS` (contoh: `21:00`). |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/add_location.php" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Toko Utama Rungkut",
    "address": "Jl. Raya Kalirungkut No. 10, Surabaya",
    "latitude": -7.320456,
    "longitude": 112.768123,
    "open_time": "08:00",
    "close_time": "21:00"
  }'
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
const payload = {
  name: "Toko Utama Rungkut",
  address: "Jl. Raya Kalirungkut No. 10, Surabaya",
  latitude: -7.320456,
  longitude: 112.768123,
  open_time: "08:00",
  close_time: "21:00",
};

this.http.post<any>(`${this.baseUrl}/add_location.php`, payload).subscribe((res) => {
  if (res.result === "success") {
    console.log("Lokasi tersimpan:", res.data);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Lokasi berhasil disimpan",
  "data": {
    "id": 1,
    "name": "Toko Utama Rungkut",
    "address": "Jl. Raya Kalirungkut No. 10, Surabaya",
    "latitude": -7.320456,
    "longitude": 112.768123,
    "open_time": "08:00:00",
    "close_time": "21:00:00"
  }
}
```

**Validasi Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "open_time dan close_time harus berformat HH:MM atau HH:MM:SS (contoh: 08:00 atau 08:00:00)"
}
```

---

### 6.12 `update_location.php` — Perbarui Lokasi

Memperbarui data lokasi toko berdasarkan `id`.

- **URL**: `POST {BASE_URL}/update_location.php` _(juga mendukung `PUT` dengan JSON body)_
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, atau `multipart/form-data`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` atau JSON body dan memvalidasi `id` (integer > 0), `name`, `address`, `latitude` (`-90`..`90`), `longitude` (`-180`..`180`), serta `open_time` & `close_time` (`HH:MM` / `HH:MM:SS`).
2. Mengecek keberadaan lokasi dengan `SELECT id FROM location WHERE id = ? LIMIT 1`; jika tidak ada -> HTTP `404`.
3. Memperbarui baris dengan `UPDATE location SET name = ?, address = ?, latitude = ?, longitude = ?, open_time = ?, close_time = ? WHERE id = ?` (binding `"ssddssi"`).
4. Mengembalikan HTTP `200 OK` beserta data terbaru.

#### Parameter yang Diterima (Body)

| Parameter    | Lokasi | Tipe     | Wajib  | Validasi / Keterangan                                 |
| :----------- | :----- | :------- | :----- | :---------------------------------------------------- |
| `id`         | Body   | `int`    | **Ya** | ID lokasi yang akan diperbarui (angka bulat positif). |
| `name`       | Body   | `string` | **Ya** | Nama lokasi baru.                                     |
| `address`    | Body   | `string` | **Ya** | Alamat lengkap baru.                                  |
| `latitude`   | Body   | `float`  | **Ya** | Koordinat lintang (`-90` sampai `90`).                |
| `longitude`  | Body   | `float`  | **Ya** | Koordinat bujur (`-180` sampai `180`).                |
| `open_time`  | Body   | `string` | **Ya** | Jam buka (`HH:MM` atau `HH:MM:SS`).                   |
| `close_time` | Body   | `string` | **Ya** | Jam tutup (`HH:MM` atau `HH:MM:SS`).                  |

#### Contoh Penggunaan

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/update_location.php" \
  -H "Content-Type: application/json" \
  -d '{
    "id": 1,
    "name": "Toko Utama Rungkut (Baru)",
    "address": "Jl. Raya Kalirungkut No. 12, Surabaya",
    "latitude": -7.320500,
    "longitude": 112.768200,
    "open_time": "07:30",
    "close_time": "22:00"
  }'
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http.post<any>(`${this.baseUrl}/update_location.php`, payload).subscribe((res) => {
  if (res.result === "success") {
    alert(res.message);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Lokasi berhasil diperbarui",
  "data": {
    "id": 1,
    "name": "Toko Utama Rungkut (Baru)",
    "address": "Jl. Raya Kalirungkut No. 12, Surabaya",
    "latitude": -7.3205,
    "longitude": 112.7682,
    "open_time": "07:30:00",
    "close_time": "22:00:00"
  }
}
```

**Lokasi Tidak Ditemukan — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "Lokasi tidak ditemukan"
}
```

---

### 6.13 `delete_location.php` — Hapus Lokasi

Menghapus satu data lokasi toko secara permanen dari tabel `location` berdasarkan `id`.

- **URL**: `POST {BASE_URL}/delete_location.php` _(juga mendukung `DELETE` dan query string `?id=...`)_
- **Content-Type Request**: `application/json`, `application/x-www-form-urlencoded`, `multipart/form-data`, atau Query String
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca `id` secara berurutan dari `$_POST['id']`, JSON body, atau `$_GET['id']`, lalu memvalidasi angka bulat positif (jika tidak valid -> HTTP `400`).
2. Menjalankan `DELETE FROM location WHERE id = ?` (binding `"i"`).
3. Memeriksa `$stmt->affected_rows`: jika `> 0` -> HTTP `200 OK`, jika `0` -> HTTP `404 Not Found`.

#### Parameter yang Diterima

| Parameter | Lokasi                                      | Tipe  | Wajib  | Keterangan                                         |
| :-------- | :------------------------------------------ | :---- | :----- | :------------------------------------------------- |
| `id`      | Body (`$_POST` / JSON) atau Query (`$_GET`) | `int` | **Ya** | ID lokasi yang akan dihapus (angka bulat positif). |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# Via POST JSON
curl -X POST "http://localhost/web_service/delete_location.php" \
  -H "Content-Type: application/json" \
  -d '{ "id": 1 }'

# Via DELETE Query String
curl -X DELETE "http://localhost/web_service/delete_location.php?id=1"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
this.http.post<any>(`${this.baseUrl}/delete_location.php`, { id: 1 }).subscribe((res) => {
  if (res.result === "success") {
    alert(res.message);
  }
});
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Lokasi berhasil dihapus"
}
```

**Lokasi Tidak Ditemukan — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "Lokasi tidak ditemukan"
}
```

---

### 6.14 `change_password.php` — Ubah Password User

Mengubah password akun user pada tabel `users` setelah memverifikasi kecocokan password lama (`password_verify`), lalu menyimpan password baru dalam bentuk hash (`password_hash`).

- **URL**: `POST {BASE_URL}/change_password.php` _(juga mendukung `PUT` dengan JSON body)_
- **Content-Type Request**: `application/x-www-form-urlencoded`, `multipart/form-data`, atau `application/json`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` dengan fallback JSON body dari `php://input`.
2. Memvalidasi input:
   - `user_id` (atau alias `id`) wajib angka bulat positif.
   - `old_password` dan `new_password` wajib diisi (tidak di-`trim`).
   - Panjang `new_password` minimal `6` karakter.
   - `new_password` tidak boleh sama dengan `old_password`.
   - Jika gagal validasi -> HTTP `400`.
3. Mencari user dengan `SELECT id, password FROM users WHERE id = ? LIMIT 1`; jika tidak ada -> HTTP `404`.
4. Memverifikasi `old_password` terhadap hash di database memakai `password_verify($oldPassword, $user['password'])`; jika salah -> HTTP `401`.
5. Meng-hash `new_password` dengan `password_hash($newPassword, PASSWORD_DEFAULT)` lalu memperbarui database:
   ```sql
   UPDATE users SET password = ? WHERE id = ?
   ```
   dengan tipe binding `"si"`.
6. Mengembalikan HTTP `200 OK` dengan pesan sukses.

#### Parameter yang Diterima (Body)

| Parameter               | Lokasi | Tipe     | Wajib  | Validasi / Keterangan                                                |
| :---------------------- | :----- | :------- | :----- | :------------------------------------------------------------------- |
| `user_id` _(atau `id`)_ | Body   | `int`    | **Ya** | ID user yang akan diubah password-nya (angka bulat positif).         |
| `old_password`          | Body   | `string` | **Ya** | Password lama saat ini untuk verifikasi.                             |
| `new_password`          | Body   | `string` | **Ya** | Password baru, minimal `6` karakter dan berbeda dari `old_password`. |

#### Contoh Penggunaan

**Menggunakan `curl` (Form URL-Encoded):**

```bash
curl -X POST "http://localhost/web_service/change_password.php" \
  -d "user_id=1" \
  -d "old_password=admin123" \
  -d "new_password=passwordbaru123"
```

**Menggunakan `curl` (JSON):**

```bash
curl -X POST "http://localhost/web_service/change_password.php" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "old_password": "admin123",
    "new_password": "passwordbaru123"
  }'
```

**Menggunakan Angular / Ionic `HttpClient` (`x-www-form-urlencoded`, sesuai pola `AccountService`):**

```typescript
changePassword(userId: number, oldPass_: string, newPass_: string): Observable<any> {
  const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
  const body = new URLSearchParams();
  body.set('user_id', String(userId));
  body.set('old_password', oldPass_);
  body.set('new_password', newPass_);
  return this.http.post(`${this.baseUrl}/change_password.php`, body.toString(), { headers });
}
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Password berhasil diubah"
}
```

**Validasi Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Password baru minimal terdiri dari 6 karakter"
}
```

```json
{
  "result": "error",
  "message": "Password baru tidak boleh sama dengan password lama"
}
```

**Password Lama Salah — HTTP `401 Unauthorized`:**

```json
{
  "result": "error",
  "message": "Password lama salah"
}
```

**User Tidak Ditemukan — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "User tidak ditemukan"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengubah password: <detail error>"
}
```

---

### 6.15 `change_account.php` — Ubah Profil Akun User

Memperbarui data profil akun (`username`, `profile_picture`, `url_type`, dan/atau upload foto via `base_64`) pada tabel `users`. Mendukung pembaruan penuh maupun **partial update** (field yang tidak dikirim akan mempertahankan nilai lama di database).

- **URL**: `POST {BASE_URL}/change_account.php` _(juga mendukung `PUT` dengan JSON body)_
- **Content-Type Request**: `application/x-www-form-urlencoded`, `multipart/form-data`, atau `application/json`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Membaca payload dari `$_POST` dengan fallback JSON body dari `php://input`.
2. Memvalidasi input:
   - `user_id` (atau alias `id`) wajib berupa angka bulat positif.
   - Minimal satu dari field `username`, `profile_picture`, `url_type`, atau `base_64` harus dikirim dalam request.
   - Jika `username` dikirim -> tidak boleh kosong dan panjangnya harus `3`–`100` karakter.
   - Jika `url_type` dikirim -> harus bernilai `'local'` atau `'external'`.
   - Jika `profile_picture` dikirim sebagai string kosong `""` (tanpa `base_64`) -> foto profil akan dikosongkan.
   - Jika gagal validasi -> HTTP `400`.
3. Mengambil data user saat ini dengan `SELECT id, username, profile_picture, url_type FROM users WHERE id = ? LIMIT 1`; jika tidak ditemukan -> HTTP `404`.
4. Jika `username` berubah, mengecek keunikan terhadap user lain (`SELECT id FROM users WHERE username = ? AND id != ? LIMIT 1`). Jika sudah dipakai user lain -> HTTP `409 Conflict`.
5. **Upload Gambar Lokal (`base_64`)**: jika parameter `base_64` diisi, `ImagePathResolver::saveBase64Image($rawBase64, 'profile', $userId)` memvalidasi dan menyimpan gambar ke `assets/profile/{id}.jpg`, lalu otomatis mengisi kolom `profile_picture` di database menjadi `simobile/assets/profile/{id}.jpg` dan `url_type` menjadi `'local'`. Jika `url_type = 'local'` dikirim tanpa `base_64` dan `profile_picture` kosong atau masih berupa URL eksternal pihak ketiga, server otomatis melakukan fallback `url_type` menjadi `'external'` agar URL eksternal lama tidak rusak menjadi path lokal fiktif; sedangkan jika `profile_picture` sudah berupa path lokal (`/simobile/assets/profile/...`), path dinormalisasi oleh `ImagePathResolver::normalizeToDbPath`.
6. Menyimpan perubahan via prepared statement:
   ```sql
   UPDATE users SET username = ?, profile_picture = ?, url_type = ? WHERE id = ?
   ```
   dengan tipe binding `"sssi"`.
7. Mengembalikan HTTP `200 OK` berisi objek `data` user terbaru, dengan field `profile_picture` yang otomatis di-resolve oleh `ImagePathResolver::resolveProfileUrl` menjadi URL lengkap saat `url_type = 'local'` (sementara di database tetap tersimpan `simobile/assets/profile/{id}.jpg`).

#### Parameter yang Diterima (Body)

| Parameter               | Lokasi | Tipe     | Wajib      | Validasi / Keterangan                                                                                                     |
| :---------------------- | :----- | :------- | :--------- | :------------------------------------------------------------------------------------------------------------------------ |
| `user_id` _(atau `id`)_ | Body   | `int`    | **Ya**     | ID user yang akan diperbarui (angka bulat positif).                                                                       |
| `username`              | Body   | `string` | Opsional\* | Unik, `3`–`100` karakter. Tidak boleh kosong jika dikirim.                                                                |
| `profile_picture`       | Body   | `string` | Opsional\* | URL eksternal foto profil (kirim `""` untuk menghapus foto profil). Diabaikan bila `base_64` dikirim.                     |
| `url_type`              | Body   | `string` | Opsional\* | Hanya menerima `"local"` atau `"external"`. Otomatis menjadi `"local"` bila `base_64` dikirim.                            |
| `base_64`               | Body   | `string` | Opsional\* | Gambar base64 (dengan/tanpa prefix `data:image/...;base64,`, maks. 5 MB). Disimpan ke `simobile/assets/profile/{id}.jpg`. |

_\*Minimal satu di antara `username`, `profile_picture`, `url_type`, atau `base_64` harus dikirim._

#### Contoh Penggunaan

**Menggunakan `curl` (Upload Foto Kamera via `base_64`):**

```bash
curl -X POST "http://localhost/simobile/change_account.php" \
  -H "Content-Type: application/json" \
  -d '{
    "user_id": 1,
    "username": "admin_toko",
    "base_64": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
  }'
```

**Menggunakan `curl` (Form URL-Encoded — URL Eksternal):**

```bash
curl -X POST "http://localhost/simobile/change_account.php" \
  -d "user_id=1" \
  -d "username=admin_toko" \
  -d "profile_picture=https://example.com/avatar.jpg" \
  -d "url_type=external"
```

**Menggunakan Angular / Ionic `HttpClient` (`x-www-form-urlencoded`, sesuai pola `AccountService`):**

```typescript
changeAccount(userId: number, username: string, urlType: string, imageValue: string): Observable<any> {
  const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
  const body = new URLSearchParams();
  body.set('user_id', String(userId));
  body.set('username', username);
  body.set('url_type', urlType);
  if (urlType === 'local' && imageValue.startsWith('data:image')) {
    body.set('base_64', imageValue);
  } else {
    body.set('profile_picture', imageValue);
  }
  return this.http.post(`${this.baseUrl}/change_account.php`, body.toString(), { headers });
}
```

#### Output yang Dihasilkan

**Sukses (Upload `base_64`) — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Profil akun berhasil diperbarui",
  "data": {
    "id": 1,
    "username": "admin_toko",
    "profile_picture": "https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/assets/profile/1.jpg",
    "url_type": "local"
  }
}
```

**Validasi Gagal — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Username harus terdiri dari 3 sampai 100 karakter"
}
```

**User Tidak Ditemukan — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "User tidak ditemukan"
}
```

**Username Sudah Dipakai User Lain — HTTP `409 Conflict`:**

```json
{
  "result": "error",
  "message": "Username sudah digunakan"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal memperbarui profil akun: <detail error>"
}
```

---

### 6.16 `get_profile.php` — Ambil Data Profil User

Mengambil data profil user terbaru (`id`, `username`, `profile_picture`, `url_type` — tanpa `password`) berdasarkan `user_id` (atau alias `id`) maupun `username`. Field `profile_picture` otomatis di-resolve menjadi full URL jika `url_type = 'local'`.

- **URL**: `GET {BASE_URL}/get_profile.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Memvalidasi parameter query (`$_GET`):
   - Jika `user_id` atau `id` diisi -> validasi harus angka bulat positif; jika tidak valid -> HTTP `400`.
   - Jika `user_id`/`id` tidak dikirim, memeriksa `username`. Jika keduanya kosong -> HTTP `400`.
2. Menjalankan prepared statement `SELECT id, username, profile_picture, url_type FROM users WHERE id = ? LIMIT 1` (atau `WHERE username = ? LIMIT 1`).
3. Jika user tidak ditemukan -> HTTP `404`.
4. Mengembalikan HTTP `200 OK` dengan `profile_picture` yang otomatis di-resolve oleh `ImagePathResolver::resolveProfileUrl(...)`.

#### Parameter yang Diterima (Query String)

| Parameter               | Lokasi          | Tipe     | Wajib      | Keterangan                                                                              |
| :---------------------- | :-------------- | :------- | :--------- | :-------------------------------------------------------------------------------------- |
| `user_id` _(atau `id`)_ | Query (`$_GET`) | `int`    | Opsional\* | ID user (angka bulat positif). Diprioritaskan jika dikirim bersamaan dengan `username`. |
| `username`              | Query (`$_GET`) | `string` | Opsional\* | Username user (dipakai jika `user_id`/`id` tidak dikirim).                              |

_\*Minimal salah satu dari `user_id` (`id`) atau `username` wajib diisi._

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# Berdasarkan user_id
curl -X GET "http://localhost/simobile/get_profile.php?user_id=1"

# Berdasarkan username
curl -X GET "http://localhost/simobile/get_profile.php?username=admin"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
getProfile(userId: number): Observable<any> {
  return this.http.get(`${this.baseUrl}/get_profile.php`, {
    params: { user_id: String(userId) }
  });
}
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "data": {
    "id": 1,
    "username": "admin",
    "profile_picture": "https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/assets/profile/1.jpg",
    "url_type": "local"
  }
}
```

**Parameter Kosong / Tidak Valid — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Parameter user_id (atau username) wajib diisi"
}
```

**User Tidak Ditemukan — HTTP `404 Not Found`:**

```json
{
  "result": "error",
  "message": "User tidak ditemukan"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengambil data profil: <detail error>"
}
```

---

### 6.17 `get_category.php` — Ambil Data Kategori

Mengambil daftar kategori produk dari tabel `categories` (`id`, `name`), terurut dari `id` terkecil ke terbesar.

- **URL**: `GET {BASE_URL}/get_category.php`
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Memvalidasi parameter query opsional (`$_GET`):
   - `id`: angka bulat positif -> menambah filter `id = ?` (jika tidak valid -> HTTP `400`).
   - `search`: teks pencarian -> menambah filter `name LIKE ?`.
2. Menjalankan prepared statement `SELECT id, name FROM categories [WHERE ...] ORDER BY id ASC`.
3. Melakukan casting `id` ke `int` dan mengembalikan JSON array (atau `[]` jika tidak ada yang cocok).

#### Parameter yang Diterima (Query String)

| Parameter | Lokasi          | Tipe     | Wajib | Keterangan                                             |
| :-------- | :-------------- | :------- | :---- | :----------------------------------------------------- |
| `id`      | Query (`$_GET`) | `int`    | Tidak | Ambil 1 kategori berdasarkan ID (angka bulat positif). |
| `search`  | Query (`$_GET`) | `string` | Tidak | Pencarian parsial nama kategori (`LIKE %search%`).     |

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
# Ambil semua kategori
curl -X GET "http://localhost/simobile/get_category.php"

# Ambil kategori berdasarkan ID
curl -X GET "http://localhost/simobile/get_category.php?id=1"

# Cari kategori
curl -X GET "http://localhost/simobile/get_category.php?search=makan"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
getCategories(): Observable<any[]> {
  return this.http.get<any[]>(`${this.baseUrl}/get_category.php`);
}
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
[
  { "id": 1, "name": "Makanan" },
  { "id": 2, "name": "Minuman" },
  { "id": 3, "name": "Elektronik" },
  { "id": 4, "name": "Perabotan" },
  { "id": 5, "name": "Alat Tulis" },
  { "id": 6, "name": "Obat-obatan" }
]
```

**Parameter `id` Tidak Valid — HTTP `400 Bad Request`:**

```json
{
  "result": "error",
  "message": "Parameter id harus berupa angka bulat positif"
}
```

**Error Server / SQL — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Gagal mengambil data kategori: <detail error>"
}
```

---

### 6.18 `cek_koneksi.php` — Cek Koneksi Server & Database

Endpoint _health check_ untuk memastikan server PHP dan database MySQL dapat dijangkau (berguna sebelum memutuskan mengambil data dari server atau fallback ke cache lokal Dexie/IndexedDB).

- **URL**: `GET {BASE_URL}/cek_koneksi.php` _(juga mendukung `POST`)_
- **Content-Type Response**: `application/json; charset=UTF-8`

#### Cara Kerja Kode

1. Mengirim header CORS (`GET, POST, OPTIONS`) dan menangani preflight `OPTIONS`.
2. Membuka koneksi database melalui `Database::connect()` lalu menjalankan query ringan `SELECT 1`.
3. Jika berhasil, mengembalikan HTTP `200 OK` dengan `{"result":"success","message":"Berhasil"}`.
4. Jika koneksi/query gagal, mengembalikan HTTP `500` dengan `{"result":"error","message":"..."}`.

#### Parameter yang Diterima

Tidak memerlukan parameter apa pun.

#### Contoh Penggunaan

**Menggunakan `curl`:**

```bash
curl -X GET "http://localhost/simobile/cek_koneksi.php"
```

**Menggunakan Angular / Ionic `HttpClient`:**

```typescript
cekKoneksi(): Observable<any> {
  return this.http.get(`${this.baseUrl}/cek_koneksi.php`);
}
```

#### Output yang Dihasilkan

**Sukses — HTTP `200 OK`:**

```json
{
  "result": "success",
  "message": "Berhasil"
}
```

**Error Koneksi / Database — HTTP `500 Internal Server Error`:**

```json
{
  "result": "error",
  "message": "Connection failed: <detail error>"
}
```

---

## 7. Daftar HTTP Status Code

| Kode  | Status                | Arti di API Ini                                                                                                                                                                                                                                                                                                                          |
| :---- | :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `200` | OK                    | Permintaan berhasil diproses (termasuk preflight `OPTIONS` dan hasil `get_product.php` / `get_category.php` / `get_transaction.php` / `get_location.php` berupa array kosong `[]`).                                                                                                                                                      |
| `400` | Bad Request           | Input tidak lengkap (field wajib kosong), format tidak valid (`url_type`, `tanggal`, `items`/`quantities`, `latitude`/`longitude`, `open_time`/`close_time`, panjang `username`/`password`/`new_password`, atau parameter filter), password baru sama dengan password lama, atau stok produk tidak mencukupi saat `add_transaction.php`. |
| `401` | Unauthorized          | `username` atau `password` salah saat `login.php`, atau `old_password` salah saat `change_password.php`.                                                                                                                                                                                                                                 |
| `404` | Not Found             | Data `user_id`, `product_id`, atau `location.id` tidak ditemukan, atau produk sudah berstatus `is_deleted = 1`.                                                                                                                                                                                                                          |
| `409` | Conflict              | `username` yang didaftarkan melalui `register.php` atau diubah melalui `change_account.php` sudah digunakan oleh user lain.                                                                                                                                                                                                              |
| `500` | Internal Server Error | Gagal terhubung ke database atau terjadi kesalahan SQL (misalnya pelanggaran Foreign Key `category_id`).                                                                                                                                                                                                                                 |

---

## 8. Troubleshooting Umum

| Gejala / Error                                                                                           | Penyebab Umum                                                                                                                | Solusi                                                                                                                           |
| :------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------- |
| `Connection failed: Access denied` atau `Unknown database`                                               | Kredensial di `connection.php` belum disesuaikan atau database belum dibuat.                                                 | Periksa `$servername`, `$username`, `$password`, `$dbname` di `connection.php` dan pastikan `db/database.sql` sudah di-import.   |
| `Cannot add or update a child row: a foreign key constraint fails`                                       | `category_id` yang dikirim saat `create_product` / `update_product` tidak terdaftar di tabel `categories`.                   | Pastikan nilai `category_id` cocok dengan `id` yang ada di tabel `categories`.                                                   |
| Produk tidak muncul di `get_product.php`                                                                 | Produk sudah pernah dihapus melalui `delete_product.php` (`is_deleted = 1`).                                                 | Tambahkan `?include_deleted=1` atau panggil dengan `?id=<id_produk>` jika memang ingin melihat produk yang sudah di-soft-delete. |
| `update_product.php` mengembalikan `404 Produk tidak ditemukan`                                          | `id` tidak ada di database atau produk sudah berstatus `is_deleted = 1`.                                                     | Pastikan `id` benar dan produk masih aktif.                                                                                      |
| `add_transaction.php` mengembalikan `400 Stok produk ... tidak mencukupi`                                | Jumlah pembelian melebihi `stock` saat ini (misalnya produk ID 3 pada seed data memiliki `stock = 0`).                       | Kurangi `quantity` atau tambahkan stok produk terlebih dahulu lewat `update_product.php`.                                        |
| `add_transaction.php` mengembalikan `400 Jumlah elemen quantities harus sama dengan jumlah elemen items` | Parameter `quantities` dikirim bersamaan dengan `items` namun panjangnya berbeda (misal `items=1,2,3` dan `quantities=5,2`). | Samakan jumlah elemen `items` dan `quantities`, atau gunakan format array of objects `[{"product_id":1,"quantity":5}]`.          |
| Error `CORS` saat memanggil API dari Ionic (`ionic serve`)                                               | Server web gagal mengeksekusi PHP (fatal error sebelum header dikirim) atau salah URL endpoint.                              | Pastikan file diakses lewat URL server PHP (`http://localhost/...`), bukan `file://`, dan cek tab **Network** di DevTools.       |
