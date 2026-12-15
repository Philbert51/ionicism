-- ============================================================
-- Database Schema & Initial Seed Data
-- Engine: MySQL / MariaDB (InnoDB, utf8mb4)
-- ============================================================
-- Catatan:
-- Jika import lewat phpMyAdmin pada database yang sudah dipilih
-- (misalnya hosting kampus), langsung jalankan file ini apa adanya.
-- Jika dijalankan di lokal (XAMPP/Laragon) tanpa memilih database,
-- hapus tanda komentar (--) pada 2 baris di bawah ini:
--
CREATE DATABASE IF NOT EXISTS simobile CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE simobile;
-- ============================================================

SET NAMES utf8mb4;
-- SET time_zone = '+07:00';

-- Hapus tabel lama (urutan dari tabel anak ke induk agar aman terhadap FK)
DROP TABLE IF EXISTS location;
DROP TABLE IF EXISTS transaction_products;
DROP TABLE IF EXISTS transactions;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;

-- ============================================================
-- 1. Tabel users
-- ============================================================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL, -- Simpan hasil hash (misal PHP password_hash())
    profile_picture TEXT NULL,
    url_type ENUM('local', 'external') NOT NULL DEFAULT 'external'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 2. Tabel categories
-- ============================================================
CREATE TABLE categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 3. Tabel products
--    Relasi: Many-to-One ke categories (1 produk hanya punya 1 kategori)
-- ============================================================
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT NULL,
    stock INT NOT NULL DEFAULT 0,
    sellingPrice INT NOT NULL,
    purchasePrice INT NOT NULL,
    imageUrl TEXT NULL,
    urlType ENUM('local', 'external') NOT NULL DEFAULT 'external',
    kategori INT NOT NULL,
    isDeleted TINYINT(1) NOT NULL DEFAULT 0, -- 0 = aktif, 1 = soft delete (disembunyikan)

    INDEX idx_products_category_id (kategori),
    INDEX idx_products_is_deleted (isDeleted),
    CONSTRAINT fk_products_category
        FOREIGN KEY (kategori) REFERENCES categories(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 4. Tabel transactions
--    Relasi: Many-to-One ke users
-- ============================================================
CREATE TABLE transactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    tanggal DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_transaksi BIGINT NOT NULL DEFAULT 0,
    is_completed TINYINT NOT NULL DEFAULT 0,

    INDEX idx_transactions_user_id (user_id),
    INDEX idx_transactions_tanggal (tanggal),
    CONSTRAINT fk_transactions_user
        FOREIGN KEY (user_id) REFERENCES users(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 5. Tabel transaction_products (Pivot / Junction Many-to-Many)
--    Menghubungkan transactions dan products + menyimpan snapshot harga saat transaksi
-- ============================================================
CREATE TABLE transaction_products (
    transaction_id INT NOT NULL,
    product_id INT NOT NULL,
    purchase_price INT NOT NULL,
    selling_price INT NOT NULL,
    quantity INT NOT NULL,
    subtotal BIGINT NOT NULL,

    PRIMARY KEY (transaction_id, product_id),
    INDEX idx_transaction_products_product_id (product_id),
    CONSTRAINT fk_tp_transaction
        FOREIGN KEY (transaction_id) REFERENCES transactions(id)
        ON UPDATE CASCADE
        ON DELETE CASCADE,
    CONSTRAINT fk_tp_product
        FOREIGN KEY (product_id) REFERENCES products(id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- 6. Tabel location
-- ============================================================
CREATE TABLE location (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    address TEXT NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    open_time TIME NOT NULL,
    close_time TIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;