-- ============================================================
-- SEED DATA AWAL (disesuaikan dengan data contoh di aplikasi)
-- ============================================================

-- User default: username 'admin', password 'admin123' (bcrypt dari PHP password_hash)
-- Catatan: AUTO_INCREMENT MySQL dimulai dari 1 sehingga user admin mendapat id = 1
INSERT INTO users (id, username, password, profile_picture, url_type) VALUES
(1, 'admin', '$2y$12$ZsKZzK.6CyC13Q3a1oOP4uyOXTNMM/C9RmRPy1qjhN3oMiMaaDRyK', 'https://images.alodokter.com/dk0z4ums3/image/upload/v1661753020/attached_image/inilah-cara-merawat-anak-kucing-yang-tepat.jpg', 'external');

-- Kategori produk
INSERT INTO categories (id, name) VALUES
(1, 'Makanan'),
(2, 'Minuman'),
(3, 'Elektronik'),
(4, 'Perabotan'),
(5, 'Alat Tulis'),
(6, 'Obat-obatan');

-- Daftar produk
INSERT INTO products (id, name, description, stock, selling_price, purchase_price, image_url, url_type, category_id, is_deleted) VALUES
(1, 'Indomie Mie Goreng', 'Mie instan goreng Indonesia.', 45, 3500, 2800, 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full//93/MTA-2583228/indomie_indomie-goreng-mie-instan--85g--_full02.jpg', 'external', 1, 0),
(2, 'Roti Aoka Rasa Coklat', 'Roti lembut isi krim coklat.', 20, 3000, 2200, 'https://down-id.img.susercontent.com/file/sg-11134201-7qvf1-lghiehxa486se8', 'external', 1, 0),
(3, 'Biskuit Roma Kelapa', 'Biskuit rasa kelapa asli, cocok untuk teman teh.', 0, 12000, 10500, 'https://id-live-01.slatic.net/p/8293784b0b00699ae5fd4d864fcd5fb8.jpg', 'external', 1, 0),
(4, 'Air Mineral Aqua 600ml', 'Air mineral dalam kemasan botol sedang.', 60, 3500, 2500, 'https://images.tokopedia.net/img/cache/700/VqbcmM/2022/9/16/f48cdf3a-697f-4b5e-aee1-02eb4690de0f.jpg.webp', 'external', 2, 0),
(5, 'Teh Pucuk Harum 350ml', 'Minuman teh melati manis pelepas haus.', 30, 4000, 3200, 'https://coreimages.lottemart.co.id/ord/06/1017616000', 'external', 2, 0),
(6, 'Kopi Kapal Api Mix (Saset)', 'Kopi hitam bubuk saset instan dengan gula.', 100, 1500, 1100, 'https://down-id.img.susercontent.com/file/7908689cc3c3e6f71a83261a9f2e6873', 'external', 2, 0),
(7, 'Baterai ABC Alkaline AA', 'Baterai ukuran AA isi 2 pcs, tahan lama.', 24, 16000, 13000, 'https://media.monotaro.id/mid01/big/Kebutuhan%20Kantor/Baterai%20Kantor/Baterai%20Mangan/Mangan%20Kotak%209V/ABC%20(Battery)%20Alkaline%20Battery%20AA%20(Baterai%20AA)/P102267219-4.jpg', 'external', 3, 0),
(8, 'Lampu LED Philips 8 Watt', 'Lampu hemat energi warna putih terang.', 12, 35000, 30000, 'https://images.tokopedia.net/img/cache/700/VqbcmM/2021/7/27/af150a3f-e073-4d03-a23e-574bda41b922.jpg.webp', 'external', 3, 0),
(9, 'Laci Plastik Mini 3 Susun', 'Laci laci kecil berbahan plastik, cocok untuk menyimpan pernak-pernik, obat, atau alat tulis.', 6, 45000, 35000, 'https://www.agencontainer.co.id/assets/uploads/1748766455_564574625751fb886cfb.jpg', 'external', 4, 0),
(10, 'Sapu Ijuk Lantai', 'Sapu ijuk lantai rumah kuat dan awet.', 8, 20000, 15000, 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTTriiir7A61zHUObKAXac6QUKqeLk1hfdyHypvz0HPRO4U1U0HQEmsuH0&s=10', 'external', 4, 0),
(11, 'Buku Tulis Sinar Dunia 38 Lembar', 'Satu buah buku tulis anak sekolah isi 38 lembar bergaris.', 40, 4500, 3500, 'https://siplah.blibli.com/data/images/SSFD-0001-00017/5a461ff5-3fe7-4a50-b4d0-3defcccc737d.jpg', 'external', 5, 0),
(12, 'Pulpen Standard AE7 Hitam', 'Bolpoin hitam lancar dan tidak mudah macet.', 50, 2000, 1200, 'https://www.static-src.com/wcsstore/Indraprastha/images/catalog/full//100/MTA-2678527/standard_standard-pen-ae7-ballpoint---black--0-5-mm--12-pcs--1-pack-_full03.jpg', 'external', 5, 0),
(13, 'Tolak Angin Cair Saset', 'Obat herbal cair untuk meredakan masuk angin.', 35, 4500, 3800, 'https://www.mandjur.co.id/cdn/shop/files/sachet.webp?v=1785923367', 'external', 6, 0),
(14, 'Obat Sakit Kepala Paramex', 'Satu strip obat pereda sakit kepala isi 4 tablet.', 10, 3000, 2200, '', 'external', 6, 0);

-- Riwayat transaksi
INSERT INTO transactions (id, user_id, tanggal, total_transaksi) VALUES
(1, 1, '2025-08-17 07:15:00', 24500),
(2, 1, '2025-10-25 09:30:00', 21000),
(3, 1, '2025-10-29 12:45:00', 15000),
(4, 1, '2025-11-11 15:20:00', 46500),
(5, 1, '2026-09-07 08:10:00', 67000),
(6, 1, '2026-09-13 11:00:00', 45000),
(7, 1, '2026-09-13 14:30:00', 23500),
(8, 1, '2026-09-17 16:45:00', 32500),
(9, 1, '2026-10-01 19:15:00', 13000),
(10, 1, '2026-10-01 06:30:00', 57500),
(11, 1, '2026-10-02 09:10:00', 8000),
(12, 1, '2026-10-03 10:45:00', 16000),
(13, 1, '2026-10-08 12:00:00', 45000),
(14, 1, '2026-10-08 13:20:00', 15500),
(15, 1, '2026-10-08 15:05:00', 16000);

-- Detail produk per transaksi
INSERT INTO transaction_products (transaction_id, product_id, purchase_price, selling_price, quantity, subtotal) VALUES
(1, 1, 2800, 3500, 5, 17500),
(1, 4, 2500, 3500, 2, 7000),
(2, 2, 2200, 3000, 3, 9000),
(2, 5, 3200, 4000, 3, 12000),
(3, 6, 1100, 1500, 10, 15000),
(4, 3, 10500, 12000, 2, 24000),
(4, 13, 3800, 4500, 5, 22500),
(5, 8, 30000, 35000, 1, 35000),
(5, 7, 13000, 16000, 2, 32000),
(6, 9, 35000, 45000, 1, 45000),
(7, 10, 15000, 20000, 1, 20000),
(7, 4, 2500, 3500, 1, 3500),
(8, 11, 3500, 4500, 5, 22500),
(8, 12, 1200, 2000, 5, 10000),
(9, 14, 2200, 3000, 2, 6000),
(9, 4, 2500, 3500, 2, 7000),
(10, 1, 2800, 3500, 10, 35000),
(10, 6, 1100, 1500, 5, 7500),
(10, 2, 2200, 3000, 5, 15000),
(11, 5, 3200, 4000, 2, 8000),
(12, 7, 13000, 16000, 1, 16000),
(13, 11, 3500, 4500, 10, 45000),
(14, 13, 3800, 4500, 2, 9000),
(14, 14, 2200, 3000, 1, 3000),
(14, 4, 2500, 3500, 1, 3500),
(15, 3, 10500, 12000, 1, 12000),
(15, 5, 3200, 4000, 1, 4000);