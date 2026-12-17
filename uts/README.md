# SIMOBILE

**SIMOBILE** adalah aplikasi kasir dan manajemen toko mobile (_Progressive Web App_ & _Hybrid Mobile App_) untuk **Toko Makmur Jaya**, dibangun menggunakan **Ionic 9**, **Angular 22**, **Capacitor 8**, **Dexie.js (IndexedDB)**, **Leaflet**, serta backend REST API **PHP + MySQL/MariaDB**.

Aplikasi ini menyediakan dashboard penjualan real-time, pengelolaan produk & stok (beserta upload foto kamera), pencatatan transaksi & keranjang belanja, riwayat transaksi, peta lokasi cabang toko, pengaturan tema gelap/terang, serta dukungan **mode offline** dengan sinkronisasi otomatis.

Link PWA: https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/pwa/

### Tim Pengembang (_Kelompok ionic serve_)

| Nama                        | NRP       |
| :-------------------------- | :-------- |
| Hans Bennett Visi Limantara | 160424057 |
| Andrea Samantha Jaolis      | 160424049 |
| Abigail Evelyn Wong         | 160424040 |
| Michael Joshua              | 160424083 |

---

## Daftar Isi

1. [Teknologi yang Digunakan](#1-teknologi-yang-digunakan)
2. [Persyaratan Sistem](#2-persyaratan-sistem)
3. [Instalasi Frontend (Ionic / Angular)](#3-instalasi-frontend-ionic--angular)
4. [Menjalankan Aplikasi](#4-menjalankan-aplikasi)
5. [Backend PHP API & Cara Menjalankannya](#5-backend-php-api--cara-menjalankannya)
6. [Konfigurasi Kredensial & Endpoint](#6-konfigurasi-kredensial--endpoint)
7. [Ringkasan Endpoint API](#7-ringkasan-endpoint-api)
8. [Daftar Fitur yang Berhasil Diimplementasikan](#8-daftar-fitur-yang-berhasil-diimplementasikan)
9. [Struktur Direktori Proyek](#9-struktur-direktori-proyek)
10. [Perintah yang Tersedia](#10-perintah-yang-tersedia)
11. [Dokumentasi Tambahan](#11-dokumentasi-tambahan)

---

## 1. Teknologi yang Digunakan

### Frontend & Mobile / PWA

- **[Ionic Framework](https://ionicframework.com/) (`@ionic/angular` v9)** & **[Angular](https://angular.dev/) (v22)** dengan **TypeScript**
- **[@angular/service-worker](https://angular.dev/ecosystem/service-workers)** (`ngsw-config.json` & `manifest.webmanifest`) untuk fitur PWA & caching App Shell
- **[Capacitor](https://capacitorjs.com/) (`@capacitor/core` v8)** + **`@capacitor/camera`** + **`@ionic/pwa-elements`** untuk akses kamera pada web maupun perangkat mobile
- **[Dexie.js](https://dexie.org/) (v4)** sebagai lapisan IndexedDB lokal untuk cache daftar produk saat offline
- **[Leaflet](https://leafletjs.com/) (v1.9)** untuk peta interaktif lokasi cabang toko
- **[RxJS](https://rxjs.dev/)** & **Ionicons**

### Backend & Database

- **PHP 8.x** dengan ekstensi **`mysqli`** (OOP `Database` class & _prepared statements_) dan opsional **GD** (konversi gambar base64 ke `.jpg`)
- **MySQL / MariaDB** (InnoDB, `utf8mb4_unicode_ci`)
- **Nginx + PHP-FPM** (untuk server production Ubuntu) atau **XAMPP / Laragon** (untuk pengembangan lokal)

---

## 2. Persyaratan Sistem

- **Node.js** (disarankan v20 LTS / v22 LTS) dan **npm**
- **Ionic CLI** (`npm install -g @ionic/cli`)
- **Git** (opsional, untuk clone repository)
- **Browser modern** (Google Chrome, Microsoft Edge, atau Mozilla Firefox)
- **Untuk menjalankan Backend API secara lokal**: **PHP 8.x** + **MySQL / MariaDB** (bisa menggunakan XAMPP, Laragon, atau instalasi PHP & MySQL mandiri)

---

## 3. Instalasi Frontend (Ionic / Angular)

1. Pastikan **Node.js** dan **npm** sudah terpasang ([nodejs.org](https://nodejs.org/)).
2. Install **Ionic CLI** secara global (jika belum ada):
   ```bash
   npm install -g @ionic/cli
   ```
3. Clone repository proyek:
   ```bash
   git clone https://github.com/Philbert51/ionicism
   ```
4. Masuk ke folder aplikasi Ionic:
   ```bash
   cd ionicism/uts
   ```
5. Install seluruh dependency proyek:
   ```bash
   npm install
   ```

---

## 4. Menjalankan Aplikasi

### A. Mode Development (Tercepat)

Menggunakan Ionic CLI (otomatis membuka browser di `http://localhost:8100`):

```bash
ionic serve
```

Atau menggunakan Angular CLI (`http://localhost:4200`):

```bash
npm start
```

> **Catatan**: Di mode development (`ionic serve` / `npm start`), Service Worker PWA (`@angular/service-worker`) otomatis nonaktif (`enabled: !isDevMode()`).

### B. Mode Production & Pengujian PWA (Offline App Shell)

1. Build aplikasi ke folder `www/`:
   ```bash
   npm run build
   ```
   Alternatif lain `ionic build --prod -- --base-href=/simobile/pwa/`
2. Jalankan folder hasil build `www/` menggunakan static HTTP server (misalnya `http-server`):
   ```bash
   npx http-server www -p 8080 -c-1
   ```
3. Buka `http://localhost:8080` di browser (Service Worker hanya aktif di `https://` atau `http://localhost`).

### C. Build untuk Android / iOS (Capacitor)

```bash
npm run build
npx cap sync
npx cap open android   # atau: npx cap open ios
```

---

## 5. Backend PHP API & Cara Menjalankannya

Aplikasi ini **sudah terhubung ke backend PHP REST API + MySQL** yang seluruh source code dan skema databasenya berada di folder `web_service/` (tidak lagi memakai mock data di memori).

### Struktur Database (`web_service/db/database.sql`)

Database terdiri dari **6 tabel** utama:

| Tabel                  | Fungsi                                                                                                                              |
| :--------------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `users`                | Akun pengguna (`id`, `username`, `password` bcrypt, `profile_picture`, `url_type`)                                                  |
| `categories`           | Kategori produk (`id`, `name`)                                                                                                      |
| `products`             | Data produk (`id`, `name`, `description`, `stock`, `sellingPrice`, `purchasePrice`, `imageUrl`, `urlType`, `kategori`, `isDeleted`) |
| `transactions`         | Header transaksi (`id`, `user_id`, `tanggal`, `total_transaksi`, `is_completed`)                                                    |
| `transaction_products` | Relasi _many-to-many_ item per transaksi beserta _snapshot_ harga beli/jual, `quantity`, dan `subtotal`                             |
| `location`             | Data cabang toko (`id`, `name`, `address`, `latitude`, `longitude`, `open_time`, `close_time`)                                      |

### Opsi A — Menjalankan Backend Secara Lokal (XAMPP / Laragon)

1. **Jalankan Apache & MySQL** di XAMPP/Laragon.
2. **Buat database baru** (misalnya `simobile` dengan collation `utf8mb4_unicode_ci`) di phpMyAdmin atau MySQL CLI.
3. **Import skema & seed data**:
   - Import `web_service/db/database.sql` _(catatan: periksa baris `is_completed TINYINT NOT NULL DEFAULT 0` pada tabel `transactions` dan pastikan diakhiri tanda koma `,` sebelum `INDEX`)_.
   - Import `web_service/db/seeder.sql` untuk mengisi data awal (1 akun admin, 6 kategori, 14 produk, 15 transaksi).
4. **Salin folder backend ke web root**:
   - Salin isi folder `web_service/` ke `C:\xampp\htdocs\simobile\` (XAMPP) atau `C:\laragon\www\simobile\` (Laragon).
   - Pastikan folder `assets/profile` dan `assets/product` di dalam `simobile/` dapat ditulis (_writable_) oleh PHP agar upload foto base64 berjalan.
5. **Konfigurasi koneksi database** di `web_service/connection.php` (lihat Bagian 6).
6. **Uji koneksi backend** di browser atau `curl`:
   ```bash
   curl http://localhost/simobile/cek_koneksi.php
   ```
   Respons yang diharapkan:
   ```json
   { "result": "success", "message": "Berhasil" }
   ```

_(Alternatif tanpa Apache: jalankan PHP built-in server dari folder induk yang berisi folder `simobile/`, misalnya `php -S localhost:8000` sehingga endpoint dapat diakses di `http://localhost:8000/simobile/...`.)_

### Opsi B — Deploy ke Server Production Ubuntu (Nginx + PHP-FPM + MySQL)

Panduan lengkap instalasi LEMP stack, konfigurasi timezone WIB (`Asia/Jakarta`), keamanan Nginx, SSL HTTPS (Certbot), dan backup database tersedia di:

- **[`web_service/DEPLOY_UBUNTU.md`](web_service/DEPLOY_UBUNTU.md)**

---

## 6. Konfigurasi Kredensial & Endpoint

### A. Kredensial Database Backend (`web_service/connection.php`)

Sesuaikan 4 properti pada class `Database` di `web_service/connection.php` dengan kredensial MySQL Anda:

```php
class Database {
    private $servername = "localhost";
    private $username   = "<username_mysql>"; // contoh lokal: "root", production: "simobile"
    private $password   = "<password_mysql>"; // contoh lokal: "", production: password user DB
    private $dbname     = "simobile";
    ...
}
```

### B. Akun Login Demo (dari `web_service/db/seeder.sql`)

Jika Anda meng-import `web_service/db/seeder.sql`, akun default yang tersedia adalah:

- **Username:** `admin`
- **Password:** `admin123` _(tersimpan di database dalam format hash bcrypt dari `password_hash()` PHP)_

### C. Konfigurasi Base URL API di Frontend Angular

Saat ini service Angular secara default mengarah ke server backend ter-deploy (`https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile`). Jika Anda menjalankan backend di server lokal (`http://localhost/simobile`) atau server lain, ubah URL endpoint pada 4 file service berikut:

| File Service                     | Endpoint yang Dipanggil                                                                                                    | Catatan Konfigurasi                                                                                                                                                                                                     |
| :------------------------------- | :------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/account-service.ts`     | `login.php`, `get_profile.php`, `change_password.php`, `change_account.php`                                                | Sudah menggunakan `https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile`                                                                                                                                      |
| `src/app/product-service.ts`     | `get_category.php`, `get_product.php`, `cek_koneksi.php`, `create_product.php`, `update_product.php`, `delete_product.php` | Perhatikan `cekKoneksi()` (baris 24) saat ini mengarah ke `https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/cek_koneksi.php` — samakan ke domain HTTPS saat deploy PWA agar tidak terkena _Mixed Content_ |
| `src/app/transaction-service.ts` | `get_transaction.php`, `add_transaction.php`, `get_dashboard.php`                                                          | Perhatikan `getAllTransactions()` (baris 379) & `addTransaction()` (baris 391) saat ini mengarah ke `https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/...` — samakan ke domain HTTPS saat deploy PWA      |
| `src/app/location-service.ts`    | `get_location.php`                                                                                                         | Sudah menggunakan `https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile`                                                                                                                                      |

### D. Penyimpanan Gambar Lokal (`web_service/image_helper.php`)

Upload gambar dari kamera dikirim dalam parameter `base_64` (maks. 5 MB) dan ditangani oleh class `ImagePathResolver`:

- **Foto Profil**: disimpan di `assets/profile/{user_id}.jpg` (nilai kolom DB: `simobile/assets/profile/{user_id}.jpg`).
- **Foto Produk**: disimpan di `assets/product/{product_id}.jpg` (nilai kolom DB: `simobile/assets/product/{product_id}.jpg`).
- Saat API mengembalikan data dengan `url_type` / `urlType = 'local'`, field `profile_picture` / `imageUrl` otomatis di-resolve menjadi URL penuh beserta _cache busting_ `?v=<filemtime>` agar perubahan foto dengan nama file yang sama langsung tampil tanpa terhalang cache browser.

---

## 7. Ringkasan Endpoint API

Seluruh endpoint mengembalikan JSON, mendukung CORS (`Access-Control-Allow-Origin: *`), serta endpoint `POST`/`PUT`/`DELETE` mendukung payload `application/x-www-form-urlencoded` (`$_POST`), `multipart/form-data`, maupun JSON body (`php://input`).

| Kategori         | Endpoint               | Method           | Deskripsi                                                                                                                                                       |
| :--------------- | :--------------------- | :--------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Health Check** | `/cek_koneksi.php`     | `GET`, `POST`    | Cek konektivitas server PHP & MySQL (untuk deteksi online/offline)                                                                                              |
| **Autentikasi**  | `/register.php`        | `POST`           | Registrasi akun user baru (password di-hash bcrypt)                                                                                                             |
| **Autentikasi**  | `/login.php`           | `POST`           | Verifikasi login user (`password_verify`)                                                                                                                       |
| **Profil**       | `/get_profile.php`     | `GET`            | Ambil data profil user by `?user_id=` atau `?username=`                                                                                                         |
| **Profil**       | `/change_account.php`  | `POST`, `PUT`    | Ubah `username`, `profile_picture` / upload `base_64`, dan `url_type` (_partial update_)                                                                        |
| **Profil**       | `/change_password.php` | `POST`, `PUT`    | Ubah password setelah verifikasi `old_password`                                                                                                                 |
| **Kategori**     | `/get_category.php`    | `GET`            | Ambil daftar kategori (`?id=`, `?search=`)                                                                                                                      |
| **Produk**       | `/get_product.php`     | `GET`            | Ambil daftar produk aktif (`?id=`, `?kategori=`, `?search=`, `?include_deleted=1`)                                                                              |
| **Produk**       | `/create_product.php`  | `POST`           | Tambah produk baru (mendukung URL eksternal maupun upload `base_64`)                                                                                            |
| **Produk**       | `/update_product.php`  | `POST`, `PUT`    | Perbarui produk aktif (mendukung URL eksternal maupun upload `base_64`)                                                                                         |
| **Produk**       | `/delete_product.php`  | `POST`, `DELETE` | Hapus produk secara _soft delete_ (`isDeleted = 1`)                                                                                                             |
| **Transaksi**    | `/add_transaction.php` | `POST`           | Buat transaksi atomik (validasi & potong stok, `items` menerima array of objects, array ID, maupun string koma `"1,2,3"`, opsional `is_completed`)              |
| **Transaksi**    | `/get_transaction.php` | `GET`            | Ambil riwayat transaksi + detail item & profit (`?id=`, `?user_id=`, `?today=1`, `?date=`, `?month=`, `?year=`, `?start_date=`, `?end_date=`, `?is_completed=`) |
| **Dashboard**    | `/get_dashboard.php`   | `GET`            | Agregasi pendapatan, keuntungan, jumlah transaksi, item terjual, produk aktif, dan produk terlaris hari ini & all-time (`?date=`, `?user_id=`)                  |
| **Lokasi**       | `/get_location.php`    | `GET`            | Ambil daftar lokasi cabang toko (`?id=`, `?search=`)                                                                                                            |
| **Lokasi**       | `/add_location.php`    | `POST`           | Tambah lokasi cabang toko beserta koordinat & jam buka–tutup                                                                                                    |
| **Lokasi**       | `/update_location.php` | `POST`, `PUT`    | Perbarui data lokasi cabang toko                                                                                                                                |
| **Lokasi**       | `/delete_location.php` | `POST`, `DELETE` | Hapus lokasi cabang toko                                                                                                                                        |

Dokumentasi parameter lengkap, contoh `curl`, contoh Angular `HttpClient`, serta contoh response sukses & error tersedia di **[`web_service/API_DOCUMENTATION.md`](web_service/API_DOCUMENTATION.md)**.

---

## 8. Daftar Fitur yang Berhasil Diimplementasikan

### PWA, Splash Screen & Mode Offline

- **Custom Animated Splash Screen** saat aplikasi pertama kali dijalankan (`AppComponent`).
- **Progressive Web App (PWA)** lengkap dengan manifest (`SIMOBILE`), ikon 72px–512px, dan Service Worker (`ngsw-config.json`) agar App Shell dapat di-cache dan di-install ke perangkat.
- **Deteksi Koneksi Real-Time & Auto-Sync**: pengecekan koneksi berkala (tiap 5 detik via `cek_koneksi.php`) dengan banner peringatan saat offline dan sinkronisasi otomatis saat koneksi kembali online.
- **Cache Offline Produk (Dexie.js / IndexedDB)**: daftar produk terakhir yang berhasil dimuat tersimpan otomatis di IndexedDB sehingga karyawan tetap dapat melihat & mencari produk (serta melihat jumlah produk di Dashboard) saat internet putus.
- **Proteksi Aksi Saat Offline**: tombol aksi yang membutuhkan server (Tambah/Ubah/Hapus produk) otomatis dinonaktifkan, dan halaman Login menampilkan tampilan fallback offline.

### Autentikasi & Navigasi

- Halaman **Login** terintegrasi dengan `login.php` + animasi masuk (`AnimationController`) dan penyimpanan sesi login di `localStorage` (`loggedInUserId`).
- Navigasi **Bottom Tab Bar** (`Dashboard`, `Produk`, `Transaksi`, `Profile`) dan **Side Menu** (`Lokasi Toko`, `Pengaturan`, `Tentang Aplikasi`, `Keluar`).
- Proteksi akses halaman (redirect otomatis ke `/login` jika belum login) serta fitur **Logout** yang membersihkan sesi.

### Dashboard Penjualan

- Sapaan personal berdasarkan `username` yang login.
- Ringkasan penjualan hari ini dari `get_dashboard.php`: **Pendapatan**, **Keuntungan**, **Item Terjual**, **Jumlah Transaksi**, dan **Produk Terlaris Hari Ini** (beserta jumlah terjual & gambar).
- Ringkasan produk toko: **Jumlah Produk Aktif** (dengan fallback dari Dexie saat offline) dan **Produk Terlaris All Time**.
- Indikator loading (`ion-spinner`) yang mempertahankan tampilan data lama saat refresh berikutnya.

### Manajemen Produk

- Daftar produk aktif lengkap dengan jumlah produk, stok, harga jual, kategori, gambar (dengan fallback gambar default), serta pencarian real-time berdasarkan nama.
- **Tambah Produk** (`/product/create`) dan **Ubah Produk** (`/product/edit/:id`) dengan validasi input, dropdown kategori dari `get_category.php`, preview gambar real-time, serta pilihan sumber gambar **URL Eksternal** atau **Kamera (`@capacitor/camera`)** dengan upload `base_64` ke server.
- **Detail Produk** (`/product/detail/:id`) menampilkan deskripsi, kategori, stok, harga beli, harga jual, dan foto.
- **Hapus Produk** menggunakan mekanisme **Soft Delete** (`isDeleted = 1`) dengan dialog konfirmasi dan animasi geser agar riwayat transaksi lama tetap utuh.

### Order & Keranjang Belanja (Kasir / POS)

- Halaman **Order** (`/order`) untuk mencari produk, menambah/mengurangi kuantitas sesuai batas stok, dan menyimpan keranjang ke `localStorage`.
- Halaman **Keranjang** (`/order/cart`) untuk meninjau daftar barang, mengubah kuantitas (`+`/`-`), menghapus item, melihat total belanja, dan mengonfirmasi transaksi ke `add_transaction.php`.

### Riwayat & Detail Transaksi

- Daftar riwayat transaksi terintegrasi dengan `get_transaction.php`.
- Filter periode: **Hari Ini**, **Bulan Ini**, dan **Filter Bulan & Tahun Tertentu** (dengan navigasi tahun sebelumnya/sesudahnya).
- Ringkasan **Total Pendapatan**, **Total Keuntungan**, dan **Jumlah Transaksi** sesuai filter aktif.
- Halaman **Detail Transaksi** (`/transactionhistory/detail/:id`) menampilkan waktu transaksi terformat, rincian item, kuantitas, subtotal, dan total item terjual.

### Lokasi Toko (Peta Interaktif)

- Halaman **Lokasi Toko** (`/location`) menampilkan peta interaktif berbasis **Leaflet** dengan layer Google Streets dan marker seluruh cabang dari `get_location.php`.
- Klik marker cabang untuk menampilkan kartu informasi **Nama Cabang**, **Alamat**, dan **Jam Operasional**.

### Profil, Pengaturan & Tentang Aplikasi

- Halaman **Profile** (`/profile`): ubah `username`, ubah foto profil lewat **URL Eksternal** atau **Kamera (`@capacitor/camera`)** dengan upload `base_64` ke `change_account.php`, serta **Ubah Password** dengan validasi password lama dan konfirmasi password baru (`change_password.php`).
- Halaman **Pengaturan** (`/settings`): sakelar **Dark Mode / Light Mode** yang tersimpan persisten di `localStorage`.
- Halaman **Tentang Aplikasi** (`/about`): informasi aplikasi SIMOBILE untuk Toko Makmur Jaya dan daftar anggota pengembang.

---

## 9. Struktur Direktori Proyek

```text
uts/
├── public/
│   ├── manifest.webmanifest          # Konfigurasi PWA (nama, display, ikon)
│   └── icons/                        # Ikon PWA (72px–512px)
├── src/
│   ├── app/
│   │   ├── about/                    # Halaman Tentang Aplikasi
│   │   ├── dashboard/                # Halaman Dashboard penjualan & ringkasan produk
│   │   ├── location/                 # Halaman peta lokasi cabang toko (Leaflet)
│   │   ├── login/                    # Halaman Login + offline fallback
│   │   ├── order/                    # Halaman Order & sub-halaman Cart (POS)
│   │   ├── product/                  # Daftar, create, edit, dan detail produk
│   │   ├── profile/                  # Halaman ubah profil, foto kamera, & password
│   │   ├── settings/                 # Halaman pengaturan Dark Mode
│   │   ├── transactionhistory/       # Riwayat transaksi & sub-halaman detail transaksi
│   │   ├── account-service.ts        # Service autentikasi & akun
│   │   ├── product-service.ts        # Service produk, kategori, & cek koneksi
│   │   ├── transaction-service.ts    # Service transaksi, keranjang, & dashboard
│   │   ├── location-service.ts       # Service lokasi cabang toko
│   │   ├── dexieservice.ts           # Database lokal IndexedDB (Dexie.js)
│   │   ├── theme.ts                  # State Dark Mode / Light Mode
│   │   └── app.component.*           # Root layout, splash screen, side menu, & tab bar
│   ├── assets/                       # Aset statis & ikon
│   └── theme/                        # Variabel tema Ionic
├── web_service/
│   ├── connection.php                # Class Database (MySQLi)
│   ├── image_helper.php              # Class ImagePathResolver (upload base_64 & URL resolver)
│   ├── cek_koneksi.php               # Health-check API
│   ├── login.php / register.php      # Autentikasi API
│   ├── get_profile.php               # Profil API
│   ├── change_account.php / change_password.php
│   ├── get_category.php              # Kategori API
│   ├── get_product.php / create_product.php / update_product.php / delete_product.php
│   ├── get_transaction.php / add_transaction.php
│   ├── get_dashboard.php             # Dashboard agregasi API
│   ├── get_location.php / add_location.php / update_location.php / delete_location.php
│   ├── db/
│   │   ├── database.sql              # Skema 6 tabel database MySQL
│   │   └── seeder.sql                # Data seed awal (admin, kategori, produk, transaksi)
│   ├── API_DOCUMENTATION.md          # Dokumentasi teknis detail seluruh endpoint API
│   └── DEPLOY_UBUNTU.md              # Panduan deploy Ubuntu Server + MySQL + Nginx
├── ngsw-config.json                  # Konfigurasi Angular Service Worker (PWA)
├── capacitor.config.ts               # Konfigurasi build Capacitor
├── angular.json
└── package.json
```

---

## 10. Perintah yang Tersedia

| Perintah                                           | Keterangan                                                                       |
| :------------------------------------------------- | :------------------------------------------------------------------------------- |
| `ionic serve`                                      | Menjalankan server development Ionic (`http://localhost:8100`)                   |
| `npm start`                                        | Menjalankan server development Angular (`http://localhost:4200`)                 |
| `npm run build`                                    | Membuat build production ke folder `www/` (mengaktifkan Service Worker PWA)      |
| `npm run watch`                                    | Build mode development dengan _file watcher_                                     |
| `npm test`                                         | Menjalankan unit test (Vitest)                                                   |
| `npm run lint`                                     | Menjalankan pemeriksaan linting (ESLint)                                         |
| `ionic build --prod -- --base-href=/simobile/pwa/` | Build production dengan base href khusus untuk PWA di subfolder `/simobile/pwa/` |

---

## 11. Dokumentasi Tambahan

- **[`web_service/API_DOCUMENTATION.md`](web_service/API_DOCUMENTATION.md)**: Dokumentasi lengkap seluruh 18 endpoint PHP API (cara kerja internal, parameter, contoh `curl` & Angular `HttpClient`, output JSON sukses/error, status code, dan troubleshooting).
- **[`web_service/DEPLOY_UBUNTU.md`](web_service/DEPLOY_UBUNTU.md)**: Panduan deploy backend PHP + MySQL + Nginx + SSL HTTPS (Certbot) di Ubuntu Server 22.04 / 24.04 LTS.
