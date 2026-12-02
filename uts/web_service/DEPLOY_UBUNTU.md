# Panduan Deploy Web Service (PHP + MySQL + Nginx) di Ubuntu Server

Panduan langkah demi langkah untuk men-deploy folder `web_service/` pada server **Ubuntu 22.04 LTS / 24.04 LTS** menggunakan **Nginx**, **PHP-FPM**, dan **MySQL Server**.

---

## Daftar Isi

1. [Prasyarat](#1-prasyarat)
2. [Update Sistem & Instalasi Stack (LEMP)](#2-update-sistem--instalasi-stack-lemp)
3. [Konfigurasi Timezone Server, PHP & MySQL (WIB)](#3-konfigurasi-timezone-server-php--mysql-wib)
4. [Setup Database & User MySQL](#4-setup-database--user-mysql)
5. [Upload File Web Service & Import SQL](#5-upload-file-web-service--import-sql)
6. [Konfigurasi Koneksi & Hak Akses File](#6-konfigurasi-koneksi--hak-akses-file)
7. [Konfigurasi Nginx Virtual Host](#7-konfigurasi-nginx-virtual-host)
8. [Konfigurasi Firewall (UFW)](#8-konfigurasi-firewall-ufw)
9. [Aktifkan HTTPS dengan Certbot (Direkomendasikan)](#9-aktifkan-https-dengan-certbot-direkomendasikan)
10. [Verifikasi & Pengujian Deploy](#10-verifikasi--pengujian-deploy)
11. [Maintenance, Backup & Troubleshooting](#11-maintenance-backup--troubleshooting)

---

## 1. Prasyarat

- Server **Ubuntu 22.04 LTS** atau **24.04 LTS** dengan akses SSH (`sudo`).
- IP publik server atau domain/subdomain (misal `api.domainanda.com`) yang DNS `A Record`-nya sudah diarahkan ke IP server.
- Folder `web_service/` dari project lokal Anda.

---

## 2. Update Sistem & Instalasi Stack (LEMP)

Masuk ke server via SSH lalu jalankan:

```bash
sudo apt update && sudo apt upgrade -y
sudo apt install -y nginx mysql-server php-fpm php-mysql php-mbstring unzip curl
```

Cek versi PHP yang terpasang agar tahu nama service & socket PHP-FPM (umumnya `8.1` di Ubuntu 22.04 atau `8.3` di Ubuntu 24.04):

```bash
php -v
ls /run/php/
```

> **Catatan**: Di seluruh perintah berikut, ganti `8.3` dengan versi PHP milik server Anda (misalnya `8.1` atau `8.2`).

Pastikan seluruh service aktif dan otomatis menyala saat server reboot:

```bash
sudo systemctl enable --now nginx mysql php8.3-fpm
sudo systemctl status nginx mysql php8.3-fpm --no-pager
```

---

## 3. Konfigurasi Timezone Server, PHP & MySQL (WIB)

Pengaturan timezone ke **WIB (`Asia/Jakarta` / `+07:00`)** penting agar fungsi tanggal seperti `NOW()` di `add_transaction.php` dan `CURDATE()` di `get_dashboard.php` / `get_transaction.php?today=1` sesuai waktu Indonesia.

### 3.1 Timezone OS Ubuntu

```bash
sudo timedatectl set-timezone Asia/Jakarta
date
```

### 3.2 Timezone PHP-FPM

Buka file `php.ini` untuk PHP-FPM:

```bash
sudo nano /etc/php/8.3/fpm/php.ini
```

Cari `date.timezone`, hapus tanda `;`, dan ubah menjadi:

```ini
date.timezone = Asia/Jakarta
```

Untuk keamanan production, pastikan juga di file yang sama:

```ini
display_errors = Off
log_errors = On
```

Restart PHP-FPM:

```bash
sudo systemctl restart php8.3-fpm
```

### 3.3 Timezone MySQL

Buka konfigurasi MySQL:

```bash
sudo nano /etc/mysql/mysql.conf.d/mysqld.cnf
```

Tambahkan baris berikut di bawah bagian `[mysqld]`:

```ini
default-time-zone = '+07:00'
```

Restart MySQL dan verifikasi:

```bash
sudo systemctl restart mysql
sudo mysql -e "SELECT NOW(), @@global.time_zone;"
```

---

## 4. Setup Database & User MySQL

### 4.1 Amankan Instalasi MySQL *(opsional tapi disarankan)*

```bash
sudo mysql_secure_installation
```

### 4.2 Buat Database & User Khusus Aplikasi

Jangan gunakan user `root` untuk koneksi aplikasi. Buat database `pos_db` dan user khusus (ganti `GantiPasswordKuat123!` dengan password kuat Anda):

```bash
sudo mysql <<'EOF'
CREATE DATABASE IF NOT EXISTS pos_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'pos_user'@'localhost'
  IDENTIFIED BY 'GantiPasswordKuat123!';

GRANT ALL PRIVILEGES ON pos_db.* TO 'pos_user'@'localhost';
FLUSH PRIVILEGES;
EOF
```

---

## 5. Upload File Web Service & Import SQL

### 5.1 Siapkan Direktori di Server

```bash
sudo mkdir -p /var/www/pos-api
sudo chown -R $USER:$USER /var/www/pos-api
```

### 5.2 Upload dari Komputer Lokal (Windows PowerShell)

Jalankan perintah berikut dari **komputer lokal** (di root folder project `uts/`):

```powershell
scp -r .\web_service\* user@IP_SERVER:/var/www/pos-api/
```

*(Alternatif: jika memakai Git, clone repo ke server lalu salin isi `web_service/` ke `/var/www/pos-api/`.)*

### 5.3 Import Skema Database & Seed Data

Kembali ke terminal SSH server, lalu import `database.sql` (wajib) dan `seeder.sql` (opsional jika ingin data contoh):

```bash
mysql -u pos_user -p pos_db < /var/www/pos-api/db/database.sql

# Opsional: jalankan baris ini jika ingin mengisi data contoh (user admin / admin123, produk, transaksi)
mysql -u pos_user -p pos_db < /var/www/pos-api/db/seeder.sql
```

Verifikasi tabel sudah terbentuk:

```bash
mysql -u pos_user -p pos_db -e "SHOW TABLES;"
```

Tabel yang seharusnya muncul: `categories`, `location`, `products`, `transaction_products`, `transactions`, `users`.

---

## 6. Konfigurasi Koneksi & Hak Akses File

### 6.1 Edit `connection.php`

```bash
nano /var/www/pos-api/connection.php
```

Sesuaikan properti koneksi dengan user MySQL yang dibuat pada Langkah 4:

```php
private $servername = "localhost";
private $username = "pos_user";
private $password = "GantiPasswordKuat123!";
private $dbname = "pos_db";
```

### 6.2 Atur Kepemilikan & Permission

Ubah kepemilikan folder ke `www-data` (user default Nginx & PHP-FPM) dan batasi permission `connection.php`:

```bash
sudo chown -R www-data:www-data /var/www/pos-api
sudo find /var/www/pos-api -type d -exec chmod 750 {} \;
sudo find /var/www/pos-api -type f -exec chmod 640 {} \;
```

---

## 7. Konfigurasi Nginx Virtual Host

Buat file konfigurasi site baru di Nginx:

```bash
sudo nano /etc/nginx/sites-available/pos-api
```

Isi dengan konfigurasi berikut (ganti `api.domainanda.com` dengan domain atau IP publik server Anda, dan pastikan path `php8.3-fpm.sock` sesuai versi PHP di Langkah 2):

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name api.domainanda.com;

    root /var/www/pos-api;
    index get_product.php;

    # Logging khusus API
    access_log /var/log/nginx/pos-api.access.log;
    error_log  /var/log/nginx/pos-api.error.log;

    # Batasi ukuran body request (misal untuk upload gambar nanti)
    client_max_body_size 10M;

    # Blokir akses publik ke folder db/, file .sql, dokumentasi .md, hidden files, dan connection.php
    location ^~ /db/ {
        deny all;
        return 404;
    }

    location ~* \.(sql|md|log|env|git)$ {
        deny all;
        return 404;
    }

    location = /connection.php {
        deny all;
        return 404;
    }

    location ~ /\. {
        deny all;
        return 404;
    }

    # Route utama
    location / {
        try_files $uri $uri/ =404;
    }

    # Eksekusi file PHP via PHP-FPM
    location ~ \.php$ {
        include snippets/fastcgi-php.conf;
        fastcgi_pass unix:/run/php/php8.3-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    }
}
```

> **Catatan**: Jika ingin men-deploy di subpath (misal `http://IP_SERVER/web_service/` pada site default), gunakan blok `alias /var/www/pos-api;` atau letakkan folder di `/var/www/html/web_service`. Menggunakan dedicated virtual host di atas lebih bersih dan aman.

Aktifkan site, nonaktifkan site `default` (jika memakai IP langsung), uji konfigurasi, lalu reload Nginx:

```bash
sudo ln -s /etc/nginx/sites-available/pos-api /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t
sudo systemctl reload nginx
```

Pastikan `sudo nginx -t` menampilkan `syntax is ok` dan `test is successful`.

---

## 8. Konfigurasi Firewall (UFW)

Izinkan hanya SSH dan trafik web (HTTP/HTTPS), biarkan port MySQL (`3306`) tertutup dari publik:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 'Nginx Full'
sudo ufw enable
sudo ufw status
```

---

## 9. Aktifkan HTTPS dengan Certbot (Direkomendasikan)

Aplikasi mobile **Ionic / Capacitor (Android & iOS)** secara default memblokir permintaan HTTP non-HTTPS (*cleartext traffic*). Jika Anda memiliki domain, aktifkan SSL gratis dari Let's Encrypt:

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.domainanda.com
```

Ikuti prompt (masukkan email, setujui ToS, dan pilih redirect HTTP -> HTTPS). Uji perpanjangan sertifikat otomatis:

```bash
sudo certbot renew --dry-run
```

---

## 10. Verifikasi & Pengujian Deploy

### 10.1 Uji Endpoint API

```bash
# 1. Uji get_product.php (seharusnya mengembalikan JSON array produk)
curl -i "http://api.domainanda.com/get_product.php"

# 2. Uji get_dashboard.php
curl -i "http://api.domainanda.com/get_dashboard.php"

# 3. Uji login.php (jika seeder.sql di-import: admin / admin123)
curl -i -X POST "http://api.domainanda.com/login.php" \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}'
```

### 10.2 Uji Keamanan Blokir File Sensitif

Pastikan kedua perintah berikut mengembalikan **HTTP `404 Not Found`** (bukan menampilkan isi file):

```bash
curl -I "http://api.domainanda.com/db/database.sql"
curl -I "http://api.domainanda.com/connection.php"
curl -I "http://api.domainanda.com/API_DOCUMENTATION.md"
```

### 10.3 Integrasi ke Aplikasi Ionic/Angular

Arahkan `baseUrl` pada service Angular Anda ke URL server:

```typescript
private baseUrl = 'https://api.domainanda.com';
// contoh pemanggilan: `${this.baseUrl}/get_product.php`
```

---

## 11. Maintenance, Backup & Troubleshooting

### Backup & Restore Database

```bash
# Backup database ke file SQL terkompresi
mysqldump -u pos_user -p pos_db | gzip > ~/backup_pos_db_$(date +%F).sql.gz

# Restore dari file backup
gunzip -c ~/backup_pos_db_2026-12-02.sql.gz | mysql -u pos_user -p pos_db
```

### Cara Cek Log Error

```bash
# Log error Nginx khusus API
sudo tail -f /var/log/nginx/pos-api.error.log

# Log PHP-FPM
sudo tail -f /var/log/php8.3-fpm.log

# Log MySQL
sudo tail -f /var/log/mysql/error.log
```

### Masalah Umum & Solusi

| Masalah | Penyebab Umum | Solusi |
| :--- | :--- | :--- |
| **502 Bad Gateway** | Versi socket di `fastcgi_pass` tidak cocok dengan PHP-FPM terpasang, atau service PHP-FPM berhenti. | Cek `ls /run/php/`, samakan path socket di `/etc/nginx/sites-available/pos-api`, lalu `sudo systemctl restart php8.3-fpm nginx`. |
| **403 Forbidden** | Permission folder/file tidak bisa dibaca user `www-data`. | Jalankan ulang `chown -R www-data:www-data /var/www/pos-api` dan `chmod` pada Langkah 6.2. |
| **`Connection failed: Access denied`** | Kredensial di `connection.php` tidak sesuai dengan user MySQL. | Cek ulang `$username`, `$password`, dan `$dbname` di `/var/www/pos-api/connection.php`, uji manual dengan `mysql -u pos_user -p pos_db`. |
| **Transaksi `today=1` / Dashboard beda hari** | Timezone MySQL masih UTC (`+00:00`). | Pastikan `default-time-zone = '+07:00'` sudah terpasang di `/etc/mysql/mysql.conf.d/mysqld.cnf` dan MySQL sudah di-restart. |
| **Aplikasi Android gagal mengakses API (`ERR_CLEARTEXT_NOT_PERMITTED`)** | API masih memakai `http://` tanpa SSL. | Gunakan domain + HTTPS (Langkah 9), atau sementara untuk development tambahkan `android:usesCleartextTraffic="true"` di `AndroidManifest.xml`. |
| **Update kode di server** | File PHP baru di-upload tapi tidak terbaca / permission berubah. | Upload ulang via `scp`/`git pull`, lalu jalankan ulang `sudo chown -R www-data:www-data /var/www/pos-api`. |
