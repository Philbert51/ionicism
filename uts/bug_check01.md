# Laporan Audit Bug — SIMOBILE (`bug_check01.md`)

Laporan ini merupakan hasil audit menyeluruh terhadap seluruh kode sumber aplikasi **SIMOBILE** (Frontend Ionic 9 / Angular 22 Zoneless + Capacitor + Dexie + PWA, serta Backend PHP 8 / MySQLi dan skema SQL) pada cabang aktif `staging`.

Setiap bug yang tercantum di bawah ini telah **diverifikasi langsung terhadap file di disk**, beserta lokasi file, nomor baris, bukti kode, akar masalah, dampak nyata saat dijalankan, dan rekomendasi perbaikan.

---

## Ringkasan Eksekutif

### Status Pemeriksaan Awal (Build & Sintaks)
| Pemeriksaan | Hasil | Catatan |
| :--- | :--- | :--- |
| TypeScript (`npx tsc --noEmit -p tsconfig.app.json`) | Lolos (0 error) | Tidak ada error tipe statis. |
| Angular Production Build (`npx ng build --configuration production`) | Lolos (0 error) | 1 warning CommonJS pada `leaflet` dan warning `browserslist`. |
| PHP Lint (`php -l web_service/*.php`, 20 file) | Lolos (0 syntax error) | Seluruh file PHP valid secara sintaks. |
| ESLint (`npx ng lint`) | 206 error, 2 warning | Mayoritas pelanggaran gaya/modernisasi Angular (`prefer-control-flow`, `prefer-inject`, `eqeqeq`). |

### Distribusi Bug Terverifikasi

| Tingkat Keparahan | Jumlah | Fokus Masalah Utama |
| :--- | :---: | :--- |
| **Critical** | 4 | Crash runtime di halaman Cart, kebocoran kredensial DB, tidak adanya autentikasi/otorisasi API backend. |
| **High** | 13 | Checkout race condition, kerusakan foto lokal (Profil & Edit Produk), `is_completed` tidak konsisten, rute rusak (`NG04002`), crash `LoginPage` saat offline, spinner/form macet saat error, bypass auth & kebocoran sesi antar akun, crash regex pencarian, Zoneless CD terlewat. |
| **Medium** | 10 | Race condition Dexie, bug rollback hapus produk, mismatch timezone UTC vs WIB, validasi input FE/BE, aset offline eksternal, bug loop keranjang, kontras Light Mode rusak, unhandled camera cancel, konflik peer dependency Capacitor 8 vs 9. |
| **Low** | 2 | Ketidaksesuaian judul/disabled UI minor, edge case `formatDate`, payload objek tunggal `add_transaction.php`, URL lokal fiktif, dan lifecycle cleanup cadangan. |
| **Total** | **29** | **Seluruhnya terverifikasi langsung pada kode sumber saat ini.** |

---

## 1. CRITICAL — Crash Runtime, Data Rusak, & Celah Keamanan Fatal

### BUG-01 — Crash `TypeError` & Keranjang Usang/Kosong Saat Kembali ke Cart atau Setelah Checkout Pertama
- **Lokasi:**
  - `src/app/order/cart/cart.page.ts` (baris 39–91, 310–317)
  - `src/app/order/cart/cart.page.html` (baris 25–38)
- **Bukti Kode:**
  - Di `cart.page.ts:80-87`, `loadCart()`, `this.cart = this.transactionService.cart`, `this.cartProducts = this.cart.items`, `this.listOfProducts = this.cart.items`, dan `this.refreshCart()` **hanya** dipanggil sekali di `ngOnInit()`.
  - Di `cart.page.ts:89-91`, `ionViewWillEnter()` hanya memanggil `this.cdr.markForCheck()`.
  - Di `cart.page.ts:310-316` setelah checkout sukses:
    ```ts
    this.transactionService.cart = {
      tanggal: new Date(),
      totalTransaksi: 0,
      items: []
    };
    this.cartProducts = [];
    this.refreshCart();
    ```
    Properti `this.listOfProducts` **tidak pernah di-reset maupun disinkronkan ulang**.
- **Akar Masalah & Dampak:**
  Karena aplikasi memakai `IonicRouteStrategy` (halaman yang pernah dikunjungi disimpan di cache sehingga `ngOnInit()` tidak dijalankan lagi):
  1. **Skenario kembali ke Order lalu tambah item baru:** User membuka Cart (1 item) -> klik Back ke `/order` -> menambah produk ke-2 -> buka Cart lagi. `listOfProducts` kini memiliki 2 item, tetapi `refreshCart()` tidak dijalankan sehingga `detailProducts` hanya punya 1 elemen. Template `cart.page.html:29` (`detailProducts[i].imageUrl`) dan `cart.page.html:34` (`detailProducts[i].name`) mengakses `detailProducts[1]` yang `undefined` -> **aplikasi langsung crash (`TypeError: Cannot read properties of undefined`)**.
  2. **Skenario transaksi ke-2 setelah checkout:** Setelah checkout pertama, `this.transactionService.cart` diganti objek baru. Pada transaksi ke-2, `this.cart`, `this.cartProducts`, dan `this.listOfProducts` di `CartPage` masih menunjuk array lama/kosong yang terputus dari `this.transactionService.cart.items`, sehingga keranjang terlihat kosong atau menampilkan item transaksi lama dan tombol `+`/`-`/`REMOVE` tidak sinkron.
- **Rekomendasi Perbaikan:**
  Pindahkan sinkronisasi state keranjang (`loadCart()`, penetapan ulang `this.cart`, `this.cartProducts`, `this.listOfProducts`, dan `this.refreshCart()`) ke dalam `ionViewWillEnter()`, serta perbarui juga `this.listOfProducts = this.transactionService.cart.items` dan `this.cart = this.transactionService.cart` setelah checkout.

---

### BUG-02 — Crash `TypeError` Saat `/order/cart/:id` Di-refresh (F5) atau Berisi Produk yang Sudah Dihapus
- **Lokasi:**
  - `src/app/order/cart/cart.page.ts` (baris 58, 103–107, 155–158, 232–255)
  - `src/app/order/cart/cart.page.html` (baris 29–34)
- **Bukti Kode:**
  - `cart.page.ts:58`: `this.products = this.productService.product;` (tidak pernah memanggil API `getAllProduct()`).
  - `cart.page.ts:104-105`: `let product = this.productService.getProductById(...); this.detailProducts.push(product);` (memasukkan `null` bila produk tidak ditemukan).
  - `cart.page.html:29, 34`: `detailProducts[i].imageUrl` dan `detailProducts[i].name` tanpa null-guard.
  - `cart.page.ts:158`: `if (qty >= item.stock) return;` (tanpa null-check `item`).
  - `cart.page.ts:236`: `if (items != null)` menghalangi penghapusan item jika produk tidak ada di `productService.product`.
- **Akar Masalah & Dampak:**
  Jika halaman `/order/cart/0` di-refresh (F5) saat `localStorage['cart']` berisi item, array `productService.product` masih kosong (`[]`). `getProductById()` mengembalikan `null`, sehingga template langsung **crash (`TypeError: Cannot read properties of null (reading 'imageUrl')`)**. Kasus yang sama terjadi jika ada produk di `localStorage['cart']` yang sebelumnya sudah dihapus (soft delete) di halaman Produk—bukan hanya crash saat render, item tersebut juga **tidak dapat dihapus** lewat `removeProduk()` karena terjebak kondisi `if (items != null)`.
- **Rekomendasi Perbaikan:**
  Di `CartPage`, pastikan `productService.product` dimuat dari API (atau Dexie) bila masih kosong sebelum memanggil `refreshCart()`. Gunakan optional chaining (`detailProducts[i]?.name`) di template, beri null-check di `plus()`, dan izinkan `removeProduk()` menghapus item dari `cart.items` berdasarkan `productId` meskipun produk sudah tidak ada di daftar aktif.

---

### BUG-03 — Tidak Ada Autentikasi & Otorisasi Server-Side pada Seluruh Endpoint PHP (IDOR / Broken Access Control)
- **Lokasi:**
  - `web_service/login.php`
  - `web_service/change_account.php`, `web_service/change_password.php`, `web_service/get_profile.php`
  - `web_service/create_product.php`, `web_service/update_product.php`, `web_service/delete_product.php`
  - `web_service/add_transaction.php`, `web_service/get_transaction.php`, `web_service/get_dashboard.php`
  - `web_service/add_location.php`, `web_service/update_location.php`, `web_service/delete_location.php`
- **Bukti Kode:**
  - `login.php:61-70` hanya mengembalikan data user tanpa menerbitkan token (JWT/Bearer) atau PHP session.
  - Seluruh endpoint memasang `Access-Control-Allow-Origin: *` dan langsung memproses `user_id` / `id` dari body/query request tanpa mengecek apakah pemanggil sudah login atau berhak mengakses data tersebut.
- **Akar Masalah & Dampak:**
  Siapa pun di internet yang mengetahui alamat API (`https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/...`) dapat:
  - Mengubah username & foto profil akun siapa saja via `POST change_account.php` (`user_id=1&username=...`) tanpa password.
  - Membuat, mengubah, atau menghapus produk (`delete_product.php`) dan lokasi toko (`delete_location.php`).
  - Menguras seluruh stok produk dengan mengirim transaksi palsu (`add_transaction.php`).
  - Membaca data omzet, keuntungan, riwayat transaksi, dan profil user mana saja.
- **Rekomendasi Perbaikan:**
  Terbitkan token autentikasi (misalnya JWT atau random API token yang disimpan di tabel `user_tokens` / session) saat `login.php` berhasil, kirim via header `Authorization: Bearer <token>` dari Angular `HttpInterceptor`, dan validasi token + kepemilikan `user_id` di awal setiap endpoint PHP (kecuali `login.php`, `register.php`, dan `cek_koneksi.php`).

---

### BUG-04 — Kredensial Database Produksi di-Hardcode di Repositori & Pesan Error SQL Dibocorkan ke Client
- **Lokasi:**
  - `web_service/connection.php` (baris 3–6, 23–26)
  - Seluruh blok `catch (mysqli_sql_exception $e)` di semua file `web_service/*.php`
- **Bukti Kode:**
  - `connection.php:3-6` menyimpan kredensial MySQL produksi secara eksplisit di source code (`$username = "simobile"; $password = "[REDACTED]";`).
  - `connection.php:25` dan seluruh endpoint PHP mengembalikan `"message" => "... " . $e->getMessage()` langsung ke respons HTTP 500 JSON.
- **Akar Masalah & Dampak:**
  1. Siapa pun yang memiliki akses ke repositori Git (atau jika file konfigurasi terekspos) langsung memperoleh password database produksi.
  2. Pesan `$e->getMessage()` membocorkan nama tabel, kolom, constraint foreign key, dan informasi internal MySQL kepada pihak luar.
- **Rekomendasi Perbaikan:**
  Pindahkan kredensial DB ke environment variable / file `.env` (atau `config.local.php`) yang di-ignore oleh `.gitignore`, segera rotasi password DB produksi, dan catat `$e->getMessage()` hanya ke `error_log()` server sementara client cukup menerima pesan error generik.

---

## 2. HIGH — Fitur Utama Rusak, Data Korup, UI Membeku, atau Crash

### BUG-05 — Tombol `KONFIRMASI TRANSAKSI` Langsung Pindah Halaman Sebelum API Selesai & Tetap Pindah Meski Gagal
- **Lokasi:**
  - `src/app/order/cart/cart.page.html` (baris 20–21)
  - `src/app/order/cart/cart.page.ts` (baris 259–326)
- **Bukti Kode:**
  ```html
  <ion-button (click)="confirmTransaction()" color="success" routerLink="/transactionhistory/">
    KONFIRMASI TRANSAKSI
  </ion-button>
  ```
- **Akar Masalah & Dampak:**
  Atribut `routerLink="/transactionhistory/"` dieksekusi **secara sinkron** bersamaan dengan dimulainya HTTP request asinkron `POST add_transaction.php`:
  1. **Race condition:** `TransactionhistoryPage.ionViewWillEnter()` langsung memanggil `getTransactionToday()` sebelum `add_transaction.php` selesai menyimpan ke MySQL, sehingga transaksi yang baru dibuat sering tidak muncul di riwayat.
  2. **Navigasi saat gagal/kosong:** Meskipun keranjang kosong (`cartProducts.length == 0`), stok habis, atau sedang offline (`addTransaction` error), pengguna tetap dilempar keluar dari halaman Cart ke `/transactionhistory/`.
  3. **Rentan double-submit:** Tombol tidak di-disable selama proses request berlangsung.
- **Rekomendasi Perbaikan:**
  Hapus atribut `routerLink="/transactionhistory/"` dari tombol. Tambahkan flag `isSubmitting` untuk menonaktifkan tombol selama request berlangsung, dan panggil `this.router.navigate(['/transactionhistory'])` **hanya** di dalam callback sukses `.subscribe()` setelah keranjang dibersihkan.

---

### BUG-06 — Ketidakkonsistenan `is_completed` di Checkout, Seeder, Dashboard, dan Transaksi
- **Lokasi:**
  - `src/app/order/cart/cart.page.ts` (baris 287)
  - `src/app/transaction-service.ts` (baris 385–398)
  - `web_service/add_transaction.php` (baris 161, 317, 331–332)
  - `web_service/db/seeder.sql` (baris 37–52)
  - `web_service/get_dashboard.php` (baris 70–165)
- **Bukti Kode:**
  - `database.sql:78` & `add_transaction.php:161`: default `is_completed` adalah `0`.
  - `transaction-service.ts:385-398`: `addTransaction(p_userId, p_items)` hanya mengirim `user_id` dan `items` (tidak mengirim `is_completed = 1`).
  - `seeder.sql:37-52`: `INSERT INTO transactions (id, user_id, tanggal, total_transaksi) VALUES ...` tidak mengisi kolom `is_completed` sehingga ke-15 transaksi seed bernilai `is_completed = 0`.
  - `get_dashboard.php:81-165`: query pendapatan, keuntungan, jumlah transaksi, dan produk terlaris tidak memfilter `t.is_completed = 1`.
- **Akar Masalah & Dampak:**
  Seluruh transaksi yang sudah selesai di-checkout dari aplikasi maupun data seed tercatat di database dengan `is_completed = 0` (belum selesai). Di sisi lain, jika API `add_transaction.php` dipanggil untuk membuat draft (`is_completed = 0`), stok produk tetap langsung dipotong (baris 317) dan transaksi draft tersebut tetap ikut terhitung dalam omzet/keuntungan Dashboard serta daftar Riwayat Transaksi.
- **Rekomendasi Perbaikan:**
  Kirim `is_completed = 1` dari `transaction-service.ts` saat checkout (atau ubah default `add_transaction.php` menjadi `1` jika endpoint ini khusus checkout selesai), tambahkan `is_completed = 1` pada `seeder.sql`, dan tambahkan filter `AND t.is_completed = 1` di `get_dashboard.php` serta query riwayat transaksi yang sudah selesai.

---

### BUG-07 — Simpan Profil Gagal Total Jika Foto Bertipe `local` & Merusak Path Foto Jika Radio `Camera` Dipilih Tanpa Memotret
- **Lokasi:**
  - `src/app/profile/profile.page.ts` (baris 88–90, 148–192)
  - `src/app/account-service.ts` (baris 78–93)
  - `web_service/change_account.php` (baris 39, 109–112, 133–147)
  - `web_service/image_helper.php` (baris 50–68, 197–219)
- **Bukti Kode:**
  - `profile.page.ts:88-90`:
    ```ts
    if (this.imageType === 'local') {
      this.base64 = this.accService.user.profile_picture; // Berisi URL HTTP "https://.../simobile/assets/profile/1.jpg?v=...", BUKAN base64!
      this.url = '';
    }
    ```
  - `profile.page.ts:166-167`: saat menekan **Save profile**, selalu memanggil `changeProfilePicture(id, this.base64, 'local')`.
  - `account-service.ts:84-85`: mengirim `body.set('base_64', url)`.
- **Akar Masalah & Dampak:**
  1. **Gagal saat ubah username pada akun berfoto lokal:** User dengan foto `local` yang hanya mengganti username lalu klik Save Profile akan mengirim URL HTTP ke field `base_64`. `ImagePathResolver::saveBase64Image()` gagal di `base64_decode()` dan mengembalikan HTTP 400 `"Format base_64 tidak valid"`.
  2. **Korupsi URL foto saat memilih radio Camera tanpa memotret:** Jika user awalnya memakai foto `external` (`https://images.alodokter.com/...`), lalu pindah ke radio `Camera` (`this.base64 == ''`) dan klik Save Profile, request mengirim `url_type=local&base_64=`. Di `change_account.php:146`, `$hasBase64` bernilai `false`, sehingga `normalizeToDbPath()` memotong domain alodokter dari foto lama dan menambahkan prefix `simobile/` -> kolom `profile_picture` di DB berubah menjadi path lokal fiktif (`simobile/dk0z4ums3/...`) yang 404!
  3. **Alert ganda & tidak konsisten:** `saveProfile()` menembak 2 HTTP request terpisah (`changeUsername` & `changeProfilePicture`) sehingga memunculkan 2 `alert('Berhasil menyimpan profil')` berturut-turut, tidak memperbarui `this.accService.user` setelah sukses, dan pada baris 190 menampilkan pesan *"URL foto profil tidak valid, foto profil dikosongkan"* padahal tidak pernah mengosongkan foto ke API.
- **Rekomendasi Perbaikan:**
  Gabungkan pembaruan `username` dan foto ke dalam **satu** pemanggilan `change_account.php`. Pisahkan variabel preview foto lama (`currentLocalPhotoUrl`) dari `newBase64` hasil kamera; hanya kirim `base_64` jika user benar-benar mengambil foto baru (dimulai dengan `data:image/`). Jika `imageType === 'local'` tetapi belum ada foto baru maupun foto lokal lama, fallback ke `'external'` seperti di `CreatePage`.

---

### BUG-08 — Edit Produk Menimpa Foto `local` Menjadi `external` dengan URL + Cache-Buster Usang
- **Lokasi:**
  - `src/app/product/edit/edit.page.ts` (baris 114–125, 170–186)
  - `src/app/product-service.ts` (baris 182–217)
- **Bukti Kode:**
  - Di `edit.page.ts:114-124`, saat data produk dimuat, **`this.imageType` tidak pernah diisi dari `product.urlType`** (tetap `'external'`), dan `this.imageUrl = product.imageUrl || ''` mengisi kolom URL dengan full URL server (`https://.../simobile/assets/product/2.jpg?v=17...`).
  - Saat klik Simpan (`edit.page.ts:170-172`), `hasLocalPhoto` bernilai `false`, `finalImageType` menjadi `'external'`, dan `updateProduct()` mengirim `urlType=external&imageUrl=https://.../simobile/assets/product/2.jpg?v=17...`.
- **Akar Masalah & Dampak:**
  Setiap kali produk yang memiliki foto lokal diedit (misalnya hanya mengubah stok atau harga), database diam-diam menimpa `urlType` dari `'local'` menjadi `'external'` dan menyimpan full URL beserta parameter `?v=...` lama secara permanen. Mekanisme path resolver otomatis dan cache-busting `?v=<filemtime>` langsung rusak untuk produk tersebut.
- **Rekomendasi Perbaikan:**
  Muat `this.imageType = product.urlType || 'external'` di `ngOnInit()`. Simpan `newBase64` terpisah dari `existingLocalUrl`; jika user tidak mengambil foto baru pada produk `local`, kirim `urlType = 'local'` dengan `imageUrl = product.imageUrl` tanpa field `base_64` (karena `update_product.php:100` sudah menyediakan `ImagePathResolver::normalizeToDbPath()` untuk menormalisasi ulang path lokal).

---

### BUG-09 — Dua `routerLink` Menuju Rute Tidak Terdaftar (`/detail-product/:id` dan `/transactionhistory/add`)
- **Lokasi:**
  - `src/app/order/order.page.html` (baris 48)
  - `src/app/transactionhistory/transactionhistory.page.html` (baris 32)
  - `src/app/app-routing.module.ts`
  - `src/app/transactionhistory/transactionhistory-routing.module.ts`
- **Bukti Kode:**
  - `order.page.html:48`: `<div routerLink="/detail-product/{{product.id - 1}}">` — rute `detail-product` tidak ada di `app-routing.module.ts`. Selain itu, `detail-product.page.ts:18-31` mengakses `product[id]` menggunakan `product.id - 1` sebagai indeks array, yang salah jika ada celah ID atau produk soft-deleted.
  - `transactionhistory.page.html:32`: `<ion-button ... routerLink="/transactionhistory/add" (click)="addTransaction()">` — rute `add` tidak ada di `transactionhistory-routing.module.ts` (hanya `''` dan `'detail/:id'`).
- **Akar Masalah & Dampak:**
  - Mengklik kartu produk di halaman `/order` melempar error Angular Router `NG04002: Cannot match any routes` dan halaman detail tidak terbuka.
  - Mengklik tombol "Tambah Transaksi Baru" di `/transactionhistory` memicu dua navigasi sekaligus—`routerLink="/transactionhistory/add"` yang melempar error `NG04002` dan `(click)="addTransaction()"` ke `/order`.
- **Rekomendasi Perbaikan:**
  Ubah tautan di `order.page.html:48` menjadi `routerLink="/product/detail/{{product.id}}"` (dan hapus modul mati `src/app/detail-product/` bila tidak dipakai). Hapus `routerLink="/transactionhistory/add"` di `transactionhistory.page.html:32` atau ganti menjadi `routerLink="/order"` tanpa `(click)` ganda.

---

### BUG-10 — Crash `TypeError` di `LoginPage.ionViewWillLeave()` Saat Offline + Kebocoran Timer Polling
- **Lokasi:**
  - `src/app/login/login.page.ts` (baris 103–114)
  - `src/app/login/login.page.html` (baris 7)
- **Bukti Kode:**
  ```ts
  // login.page.ts:103-114
  ionViewWillLeave() {
    const loginCard = document.querySelector(".login-card") as HTMLElement;
    const headerText = document.querySelector(".header-section") as HTMLElement;

    loginCard.style.opacity = "0";   // <-- null jika offlineMode === true!
    headerText.style.opacity = "0";

    this.timerSubscription?.unsubscribe(); // <-- Tidak pernah dijalankan jika baris 109 throw!
  }
  ```
- **Akar Masalah & Dampak:**
  Karena `<div class="login-container" *ngIf="!offlineMode">` menghapus `.login-card` dan `.header-section` dari DOM saat offline, meninggalkan `/login` dalam kondisi offline langsung melempar **`TypeError: Cannot read properties of null (reading 'style')`**. Akibatnya, `this.timerSubscription?.unsubscribe()` di baris 113 terlewati sehingga polling `cekKoneksi()` setiap 5 detik terus berjalan permanen di background.
- **Rekomendasi Perbaikan:**
  Selalu lakukan `this.timerSubscription?.unsubscribe()` di baris pertama `ionViewWillLeave()` (dan di `ngOnDestroy()`), serta tambahkan null-check (`if (loginCard) loginCard.style.opacity = '0'; if (headerText) headerText.style.opacity = '0';`).

---

### BUG-11 — Spinner & Form Terkunci Permanen (`isLoading = true`) serta Crash `error.error.message` Saat API Gagal
- **Lokasi:**
  - `src/app/product/create/create.page.ts` (baris 94, 133, 155–157)
  - `src/app/product/edit/edit.page.ts` (baris 99, 173, 197–199)
  - `src/app/profile/profile.page.ts` (baris 61, 101–109, 158, 174, 185, 235, 240)
  - `src/app/transactionhistory/transactionhistory.page.ts` (baris 58–123, 158, 173–176)
  - `src/app/location/location.page.ts` (baris 59, 68–71, 107–124)
  - `src/app/login/login.page.ts` (baris 131–135)
  - `src/app/product/product.page.ts` (baris 129)
- **Bukti Kode:**
  - `create.page.ts:155-157` & `edit.page.ts:197-199`: callback error hanya berisi `console.error(error.error.message)` — tidak mereset `this.isLoading = false`, tidak memanggil `this.cdr.detectChanges()`, dan tidak menampilkan alert ke pengguna.
  - `profile.page.ts:101-103`: callback error `refreshUserData()` tidak mereset `this.isLoading = false` maupun memanggil `cdr.detectChanges()`.
  - `transactionhistory.page.ts:61-122`: ketiga `.subscribe()` di `getTransactions()` **tidak memiliki error callback sama sekali**, dan cabang `bulanini` & `filterperiode` tidak pernah mengubah `this.isFirstLoading = false`!
  - `location.page.ts:110-124`: `getAllLocations().subscribe(...)` **tidak memiliki error callback**, dan `cekKoneksi()` error (baris 68–71) tidak mereset `this.isLoading = false`.
  - `login.page.ts:132`: `alert('Login gagal: ' + error.error.message)` — jika koneksi putus/timeout/502, `error.error` bisa `null` atau `ProgressEvent`, sehingga `error.error.message` melempar `TypeError` sebelum `this.isLoading = false` (baris 133) sempat dieksekusi!
- **Akar Masalah & Dampak:**
  Setiap kali terjadi gangguan jaringan, timeout, atau error 400/500 dari server, seluruh input (`[disabled]="isLoading"`) dan tombol aksi di halaman-halaman tersebut menjadi **terkunci permanen** dengan spinner berputar tanpa henti hingga aplikasi di-reload.
- **Rekomendasi Perbaikan:**
  Tambahkan error callback lengkap pada seluruh `.subscribe()` yang mereset `this.isLoading = false`, menampilkan pesan error dengan fallback aman (`error?.error?.message || 'Terjadi kesalahan koneksi'`), dan memanggil `this.cdr.detectChanges()`. Set `this.isFirstLoading = false` pada semua cabang `getTransactions()`.

---

### BUG-12 — Mode Offline Dashboard Menyembunyikan Seluruh Konten Termasuk `numOfProducts` dari Dexie
- **Lokasi:**
  - `src/app/dashboard/dashboard.page.html` (baris 24–30, 52, 68, 84, 97, 112, 144, 160)
  - `src/app/dashboard/dashboard.page.ts` (baris 74, 103, 142, 148–159)
- **Bukti Kode:**
  - `dashboard.page.ts:74, 103, 142` memanggil `this.loadNumOfProductsFromDexie()` saat offline.
  - `dashboard.page.html:52, 68, 84, 97, 112, 160` sudah menulis fallback `{{ offlineMode ? ' -' : ... }}` di dalam `<div id="content">`.
  - Namun `dashboard.page.html:30` menulis `<div id="content" *ngIf="!offlineMode">` dan `#offline-fallback` di `dashboard.page.scss:1-7` menutupi seluruh viewport (`position: fixed; z-index: 99999`).
- **Akar Masalah & Dampak:**
  Seluruh logika `loadNumOfProductsFromDexie()` dan tampilan kartu `'-'` saat offline menjadi sia-sia karena seluruh `<div id="content">` dihapus dari DOM saat `offlineMode === true`.
- **Rekomendasi Perbaikan:**
  Jika Dashboard memang ingin menampilkan `numOfProducts` dari Dexie saat offline, hilangkan `*ngIf="!offlineMode"` pada `#content` dan ganti overlay penuh `#offline-fallback` dengan banner notifikasi offline (seperti di `product.page.html:8-10`).

---

### BUG-13 — Celah Auth Guard Halaman, Side Menu Aktif Saat Logout, & Crash Leaflet di `LocationPage` Saat Belum Login
- **Lokasi:**
  - `src/app/app.component.html` (baris 2–40)
  - `src/app/order/order.page.ts`, `src/app/order/cart/cart.page.ts`, `src/app/settings/settings.page.ts`, `src/app/about/about.page.ts`
  - `src/app/dashboard/dashboard.page.ts` (baris 50–79)
  - `src/app/location/location.page.ts` (baris 36–74, 151)
  - `src/app/product/create/create.page.ts` (baris 82–86)
  - `src/app/product/detail/detail.page.ts` (baris 26–37)
  - `src/app/transactionhistory/detail/detail.page.ts` (baris 28–37)
- **Bukti Kode:**
  - `app.component.html:2`: `<ion-menu auto-hide="true" contentId="main-content">` tidak memakai `[disabled]="!accountService.isLogin"`, sehingga pengguna yang belum login di `/login` tetap dapat menggeser menu samping untuk membuka `/location`, `/settings`, `/about`.
  - `OrderPage`, `CartPage`, `SettingsPage`, dan `AboutPage` tidak memeriksa `accountService.isLogin` sama sekali.
  - `CreatePage:82-84`, `Product/DetailPage:26-28`, dan `Transactionhistory/DetailPage:28-30` tidak menyertakan `return;` setelah `this.router.navigate(['/login'])`, sehingga tetap menjalankan request API saat belum login.
  - `DashboardPage` dan `LocationPage` hanya mengecek `isLogin` di `ngOnInit()`, bukan di `ionViewWillEnter()`. Khusus pada `LocationPage`:
    - Jika diakses saat belum login, `ngOnInit()` melakukan `return` di baris 41 **sebelum** baris 47 (`this.markerIcon = L.icon(...)`), sehingga `this.markerIcon` tetap `""` (string kosong).
    - Ionic tetap mengeksekusi `ionViewWillEnter()` -> `getAllLocations()` -> `updateMarkers()` -> `L.marker(..., { icon: "" })` (baris 151), yang **melempar crash Leaflet** (`TypeError: options.icon.createIcon is not a function`).
- **Rekomendasi Perbaikan:**
  Pasang Angular Route Guard (`canActivate`) pada rute terproteksi di `app-routing.module.ts`, tambahkan `[disabled]="!accountService.isLogin"` pada `<ion-menu>`, tambahkan `return` setelah redirect di semua halaman, dan cek `isLogin` di `ionViewWillEnter()` pada `DashboardPage` dan `LocationPage`.

---

### BUG-14 — Kebocoran Sesi Antar Akun: Password Tertinggal di Form Login, Keranjang Tidak Dibersihkan, & Username Dashboard Usang
- **Lokasi:**
  - `src/app/login/login.page.ts` (baris 30–50, 121–130)
  - `src/app/account-service.ts` (baris 8–17, 106–109)
  - `src/app/app.component.ts` (baris 300–304)
  - `src/app/dashboard/dashboard.page.ts` (baris 45–47)
- **Bukti Kode:**
  - `login.page.ts:121-130`: setelah login berhasil, `this.username` dan `this.password` tidak dikosongkan.
  - `account-service.ts:106-109`: `logout()` hanya menjalankan `this.isLogin = false; localStorage.removeItem('loggedInUserId');` — tidak membersihkan `localStorage['cart']`, `transactionService.cart`, maupun `accountService.user`.
  - `dashboard.page.ts:46`: `this.username = this.accountService.getUsername();` hanya dieksekusi sekali di `constructor()`, sementara `account-service.ts:8-14` menginisialisasi default hardcoded `{ id: 1, username: 'admin', ... }`.
- **Akar Masalah & Dampak:**
  1. **Risiko keamanan di perangkat kasir bersama:** Setelah Kasir A logout dan kembali ke `/login` (halaman yang di-cache Ionic), **username dan password plaintext Kasir A masih terisi di kolom input**, sehingga orang berikutnya tinggal menekan tombol "Masuk".
  2. **Keranjang lintas akun:** Jika Kasir A logout dengan barang masih di keranjang, Kasir B yang login selanjutnya langsung mewarisi keranjang Kasir A.
  3. **Username Dashboard salah/usang:** Setelah refresh (F5) saat login sebagai akun selain `admin` (mis. `kasir1`), Dashboard menampilkan `"Hello, admin!"`. Setelah logout lalu login akun lain, atau setelah mengganti username di halaman Profile, Dashboard tetap menampilkan username lama.
- **Rekomendasi Perbaikan:**
  Kosongkan `this.username = ''; this.password = '';` saat login berhasil dan di `ionViewWillEnter()` pada `LoginPage` (juga cek `if (this.accountService.isLogin)` di `ionViewWillEnter()`). Pada `logout()`, bersihkan `localStorage['cart']`, reset `transactionService.cart`, dan reset `accountService.user`. Di `DashboardPage.ionViewWillEnter()`, muat ulang data user dari `accountService.refreshUserData(loggedInUserId)` lalu perbarui `this.username`.

---

### BUG-15 — Pencarian Produk Crash (`SyntaxError`) Jika Pengguna Mengetik Karakter Khusus Regex
- **Lokasi:**
  - `src/app/product-service.ts` (baris 229–244)
- **Bukti Kode:**
  ```ts
  // product-service.ts:233
  const regexCari = new RegExp(searchQuery, 'i');
  ```
- **Akar Masalah & Dampak:**
  Input `searchQuery` langsung dimasukkan ke konstruktor `RegExp` tanpa di-escape. Jika pengguna mengetik karakter seperti `(`, `[`, `\`, `*`, `+`, atau `?` — misalnya saat mencari produk seed **`Kopi Kapal Api Mix (Saset)`** (`seeder.sql:26`) dengan mengetik `(saset` — JavaScript langsung melempar **`SyntaxError: Invalid regular expression: /(saset/: Unterminated group`**, merusak fungsi pencarian di halaman Produk maupun Order.
- **Rekomendasi Perbaikan:**
  Ganti `RegExp` dengan pencarian substring yang aman dan lebih cepat:
  ```ts
  const query = searchQuery.trim().toLowerCase();
  return this.product.filter(p => (p.name ?? '').toLowerCase().includes(query));
  ```

---

### BUG-16 — Pembaruan UI Terlewat di Mode Zoneless Angular 22 Karena Callback Asinkron Tidak Memanggil `ChangeDetectorRef`
- **Lokasi:**
  - `angular.json` (baris 22: `"polyfills": []`) & `package.json` (tanpa `zone.js`)
  - `src/app/product/create/create.page.ts` (baris 86–92)
  - `src/app/product/edit/edit.page.ts` (baris 91–97)
  - `src/app/login/login.page.ts` (baris 40–43)
  - `src/app/order/cart/cart.page.ts` (baris 287–318)
- **Bukti Kode:**
  - `create.page.ts:86-92` & `edit.page.ts:91-97`: mengisi `this.kategoriList = this.productService.kategori;` di dalam `getAllCategory().subscribe(...)` tanpa `this.cdr.detectChanges()` atau `this.cdr.markForCheck()`.
  - `login.page.ts:40-43`: mengubah `this.offlineMode = false;` di dalam `cekKoneksi().subscribe(...)` tanpa `this.cdr.detectChanges()`.
  - `cart.page.ts:288-317`: mereset state keranjang setelah `addTransaction().subscribe(...)` tanpa `this.cdr.detectChanges()`.
- **Akar Masalah & Dampak:**
  Aplikasi berjalan di **Angular 22 Zoneless** (tanpa `zone.js`), sehingga mutasi properti komponen di dalam callback HTTP asinkron tidak otomatis memicu render ulang DOM. Dropdown Kategori di halaman Tambah Produk (atau di halaman Edit Produk jika `getAllCategory` selesai lebih lambat dari `getAllProduct`) bisa tampil kosong hingga ada interaksi lain; status offline di halaman Login bisa tidak langsung hilang saat kembali masuk halaman secara online.
- **Rekomendasi Perbaikan:**
  Panggil `this.cdr.detectChanges()` (atau `this.cdr.markForCheck()`) di akhir setiap callback sukses & error asinkron (`.subscribe()`, `.then()`), atau migrasikan state tampilan ke Angular Signals (`signal()`).

---

### BUG-17 — Halaman Detail Produk Blank Saat Di-refresh (F5) & Stok Halaman Order Usang Setelah Checkout
- **Lokasi:**
  - `src/app/product/detail/detail.page.ts` (baris 31–38)
  - `src/app/order/order.page.ts` (baris 42–50)
- **Bukti Kode:**
  - `product/detail/detail.page.ts:37`: `this.product = this.productService.getProductById(this.productId);` hanya membaca array di memori (`this.productService.product`).
  - `order.page.ts:42-50`: `this.loadProducts()` hanya dipanggil di `ngOnInit()`, sementara `ionViewWillEnter()` hanya memanggil `this.cdr.markForCheck()`.
- **Akar Masalah & Dampak:**
  1. Jika `/product/detail/1` di-refresh (F5) atau diakses langsung lewat URL, `productService.product` masih `[]` -> `this.product` bernilai `null` -> layar detail produk kosong sepenuhnya (blank).
  2. Setelah kasir menyelesaikan transaksi di Cart lalu membuka `/order` lagi untuk transaksi berikutnya, daftar produk di `OrderPage` (yang di-cache Ionic) masih menampilkan **stok lama sebelum transaksi**. Kasir bisa memasukkan kuantitas melebihi stok tersisa di server, yang kemudian gagal saat checkout.
- **Rekomendasi Perbaikan:**
  Di `Product/DetailPage`, bila `getProductById()` mengembalikan `null`, lakukan fetch `get_product.php?id=...` (dan `getAllCategory()` bila kategori kosong) serta panggil `cdr.detectChanges()`. Di `OrderPage`, panggil `this.loadProducts()` dan `this.transactionService.loadCart()` di dalam `ionViewWillEnter()`.

---

## 3. MEDIUM — Bug Fungsional, Concurrency, Timezone, Validasi, & UI

### BUG-18 — Race Condition & Potensi `ConstraintError` pada `Dexieservice.saveProduct()`
- **Lokasi:**
  - `src/app/dexieservice.ts` (baris 31–55)
- **Bukti Kode:**
  ```ts
  async saveProduct(products: any[]): Promise<void> {
    await this.myProducts.clear();
    for (let i = 0; i < products.length; i++) {
      ...
      await this.myProducts.add({ id, name, ... });
    }
  }
  ```
- **Akar Masalah & Dampak:**
  Operasi `clear()` dan loop `add()` berjalan satu per satu di luar transaksi IndexedDB (`Dexie.transaction`). Jika `saveProduct()` dipanggil dua kali secara tumpang tindih (misal saat navigasi cepat atau status online-offline berubah-ubah), pemanggilan kedua bisa mengeksekusi `clear()` di tengah loop pemanggilan pertama, atau keduanya mencoba `add()` dengan `id` yang sama -> melempar `ConstraintError: Key already exists in the object store` dan meninggalkan cache IndexedDB dalam keadaan parsial/rusak.
- **Rekomendasi Perbaikan:**
  Bungkus dalam satu transaksi atomik dan gunakan `bulkPut`:
  ```ts
  async saveProduct(products: any[]): Promise<void> {
    await this.transaction('rw', this.myProducts, async () => {
      await this.myProducts.clear();
      await this.myProducts.bulkPut(products.map(p => ({ ... })));
    });
  }
  ```

---

### BUG-19 — Hapus Produk: Animasi & Pengurangan Counter Tanpa Rollback Error + Manipulasi DOM Angular Langsung
- **Lokasi:**
  - `src/app/product/product.page.ts` (baris 203–240)
- **Bukti Kode:**
  - Baris 225 mengurangi `this.productsLength--` dan baris 226 memutar animasi `translateX(80%)` + `opacity: -1` (nilai CSS opacity minimum yang valid adalah `0`) **sebelum** request HTTP `deleteProduct(id)` berhasil.
  - Baris 234–236 error callback benar-benar kosong (`// console.error(...)`).
  - Baris 232 memanggil `deletedCard.remove()` langsung pada elemen DOM yang dikelola `*ngFor` Angular.
- **Akar Masalah & Dampak:**
  Jika `delete_product.php` gagal (koneksi putus atau error server), kartu produk tetap hilang dari layar, `productsLength` tetap berkurang 1, dan pengguna tidak diberi tahu bahwa penghapusan gagal. Selain itu, memanggil `.remove()` secara manual pada node milik `*ngFor` dapat memicu ketidaksinkronan DOM pada renderer Angular.
- **Rekomendasi Perbaikan:**
  Jalankan request `deleteProduct(id)` terlebih dahulu (atau kembalikan animasi & counter di error callback disertai `alert()`). Jangan memanggil `deletedCard.remove()`—biarkan `this.loadProducts()` (atau `filter` array `this.products`) yang menghapus elemen lewat Angular.

---

### BUG-20 — Timezone MySQL/PHP Tidak Diset ke WIB (`+07:00`), Menyebabkan Mismatch Data "Hari Ini" & "Bulan Ini"
- **Lokasi:**
  - `web_service/connection.php` (baris 9–28)
  - `web_service/db/database.sql` (baris 16: `-- SET time_zone = '+07:00';`)
  - `web_service/get_dashboard.php` (baris 70)
  - `web_service/get_transaction.php` (baris 56)
  - `web_service/add_transaction.php` (baris 293)
  - `src/app/transactionhistory/transactionhistory.page.ts` (baris 85)
- **Akar Masalah & Dampak:**
  Server Ubuntu/MySQL di Azure secara default memakai zona waktu **UTC (`+00:00`)**, sementara `connection.php` tidak pernah menjalankan `SET time_zone = '+07:00'` dan PHP tidak memanggil `date_default_timezone_set('Asia/Jakarta')`. Akibatnya, antara pukul **00:00–06:59 WIB**:
  - Transaksi baru tercatat dengan jam 7 jam lebih lambat (tanggal kemarin dalam UTC).
  - Query `CURDATE()` pada Dashboard dan Riwayat "Hari Ini" masih mengambil transaksi tanggal kemarin, sementara filter "Bulan Ini" di frontend (yang menghitung `new Date()` di zona waktu browser WIB) menjadi tidak sinkron pada pagi hari tanggal 1 setiap bulan.
- **Rekomendasi Perbaikan:**
  Tambahkan `$this->conn->query("SET time_zone = '+07:00'");` di `Database::connect()` (`connection.php`) dan `date_default_timezone_set('Asia/Jakarta');` (atau atur `default-time-zone = '+07:00'` pada konfigurasi MySQL server).

---

### BUG-21 — Validasi Input Tidak Ketat/Konsisten di Form Produk & Endpoint `create_product.php` / `update_product.php`
- **Lokasi:**
  - `src/app/product/create/create.page.ts` (baris 103–159)
  - `src/app/product/edit/edit.page.ts` (baris 140–202)
  - `web_service/create_product.php` (baris 24–57)
  - `web_service/update_product.php` (baris 24–58)
- **Bukti Kode:**
  - `create.page.ts:105-117` & `edit.page.ts:142-152` tidak memvalidasi `checkProductLink(this.imageUrl)` sebelum submit dan tidak menggunakan `.trim()` (input spasi `"   "` lolos di client, lalu di-trim jadi kosong di `ProductService` -> ditolak 400 oleh server -> memicu bug loading macet BUG-11).
  - `edit.page.ts:140-152` tidak memvalidasi `selectedKategori == -1 || selectedKategori == null`.
  - `create_product.php` & `update_product.php` memakai cast `(int)` langsung tanpa `FILTER_VALIDATE_INT`, tidak menolak `stock < 0`, `sellingPrice <= 0`, atau `purchasePrice <= 0`, dan tidak mengecek keberadaan `kategori` sebelum insert/update (jika kategori tidak ada, melempar HTTP 500 error Foreign Key).
- **Rekomendasi Perbaikan:**
  Gunakan `.trim()`, cek `checkProductLink()`, dan validasi `selectedKategori` di `CreatePage` & `EditPage`. Di backend PHP, validasi nilai integer non-negatif/positif dengan `filter_var(..., FILTER_VALIDATE_INT)` serta cek keberadaan ID kategori (kembalikan HTTP 400 jika tidak valid).

---

### BUG-22 — Kondisi Template `*ngIf="products != []"`, Produk Kosong Soft-Deleted, & `imageUrl === null`
- **Lokasi:**
  - `src/app/product/product.page.html` (baris 41, 47, 53–58)
  - `src/app/product/detail/detail.page.html` (baris 18–21)
  - `src/app/order/order.page.html` (baris 29, 40–45)
  - `src/app/transactionhistory/detail/detail.page.html` (baris 33–35)
- **Bukti Kode:**
  - `product.page.html:47`: `<div *ngIf="products != []">` — dalam JavaScript, perbandingan referensi dengan literal `[]` **selalu bernilai `true`** bahkan ketika `products` kosong.
  - `product.page.html:41` & `order.page.html:29`: `*ngIf="products.length == 0"` tidak menampilkan pesan `"Tidak Ada Produk"` jika seluruh elemen di array bertanda `isDeleted == true`.
  - Keempat template mengecek `imageUrl !== ''` / `imageUrl === ''`. Kolom MySQL `products.imageUrl` mengizinkan `NULL`; jika bernilai `null`/`undefined`, kondisi `null !== ''` bernilai `true` sehingga `<ion-img [src]="null">` dirender alih-alih gambar fallback.
- **Rekomendasi Perbaikan:**
  Ganti `products != []` menjadi `productsLength > 0`, ganti kondisi kosong menjadi `productsLength === 0`, dan ganti pengecekan gambar menjadi `*ngIf="product.imageUrl"` / `*ngIf="!product.imageUrl"`.

---

### BUG-23 — Aset Fallback Gambar (`no_image.jpg`) & Marker Peta Mengandalkan URL Eksternal (Gagal Saat Offline)
- **Lokasi:**
  - `https://ubaya.fun/no_image.jpg` di: `product.page.html:57`, `product/detail/detail.page.html:20`, `create.page.html:27`, `edit.page.html:133`, `profile.page.html:52`, `order.page.html:44`, `cart.page.html:31`, `transactionhistory/detail/detail.page.html:35`
  - `https://toppng.com/uploads/preview/...` di `src/app/location/location.page.ts:48`
- **Akar Masalah & Dampak:**
  Saat perangkat berada dalam mode offline (PWA + Dexie di halaman Produk), semua produk tanpa gambar gagal memuat `https://ubaya.fun/no_image.jpg` sehingga menampilkan ikon gambar pecah karena aset tersebut bukan bagian dari `src/assets/` yang di-cache Service Worker. Ikon marker dari `toppng.com` juga berisiko diblokir oleh hotlink protection pihak ketiga.
- **Rekomendasi Perbaikan:**
  Simpan gambar `no_image.jpg` dan `marker-icon.png` secara lokal di `src/assets/` dan rujuk menggunakan path relatif `assets/...` agar otomatis masuk cache PWA (`ngsw-config.json`).

---

### BUG-24 — Bug Mutasi Array dalam Loop (`KurangQty` & `removeProduk`) serta Loop Redundant di `loadCart()`
- **Lokasi:**
  - `src/app/order/order.page.ts` (baris 192–202)
  - `src/app/order/cart/cart.page.ts` (baris 231–255)
  - `src/app/transaction-service.ts` (baris 690–700)
- **Bukti Kode:**
  - `order.page.ts:192-202`:
    ```ts
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      if (p_productId == this.transactionService.cart.items[i].id) { ... }
      if (this.transactionService.cart.items[i].quantity == 0) {
        this.removeProduk(p_productId); // <-- di luar if (p_productId == ...), splice tanpa break!
      }
    }
    ```
  - `cart.page.ts:233, 238-246`: `saveCart()` dipanggil sebelum penghapusan, dan `deleteitems()` (`splice`) dipanggil di dalam `for` tanpa `break`.
  - `transaction-service.ts:694-698`: `JSON.parse(data)` tanpa `try/catch` (crash jika `localStorage['cart']` korup), dan loop `for (let i = 0; i < this.transactions.length; i++) { this.cart.tanggal = new Date(this.cart.tanggal); }` mengulang konversi tanggal 15 kali mengikuti panjang data dummy `transactions`.
- **Rekomendasi Perbaikan:**
  Pindahkan pengecekan `quantity <= 0` ke dalam blok `if (p_productId == ...)` dan tambahkan `break;` setelah penghapusan. Bungkus `JSON.parse()` dengan `try/catch` dan hapus loop `for` yang tidak perlu pada `loadCart()`.

---

### BUG-25 — Masalah Tampilan Light Mode (Judul Login Tidak Terlihat, Header Cart Gelap, & CSS Variable Tidak Valid)
- **Lokasi:**
  - `src/app/login/login.page.scss` (baris 32–34, 45–50)
  - `src/app/order/cart/cart.page.scss` (baris 21–27)
  - `src/app/app.component.ts` (baris 53)
- **Bukti Kode:**
  - `login.page.scss:48`: `.header-section { color: white; }` sementara background gradient di baris 33 sudah dikomentari. Saat Light Mode (`--ion-background-color: #f9fafb`), teks putih `"Selamat Datang / Masuk Untuk Melanjutkan"` menyatu dengan latar putih dan tidak terlihat.
  - `cart.page.scss:25`: `.stickUp { background: rgb(63, 63, 63); }` hardcoded gelap sementara di Light Mode teks menggunakan `#111827`, sehingga tulisan `Total: ...` hampir tidak terbaca.
  - `app.component.ts:53`: `'--ion-card-color': '--ion-color-medium'` — sintaks CSS tidak valid (seharusnya `'var(--ion-color-medium)'`).
- **Rekomendasi Perbaikan:**
  Gunakan variabel tema `var(--ion-text-color)` pada `.header-section` dan `var(--ion-card-background)` pada `.stickUp`, serta perbaiki nilai CSS di `app.component.ts:53` menjadi `'var(--ion-color-medium)'`.

---

### BUG-26 — Duplikasi Request `setup()` di `ProfilePage` & Unhandled Promise Rejection Saat Batal Mengambil Foto Kamera
- **Lokasi:**
  - `src/app/profile/profile.page.ts` (baris 46–53, 194–203)
  - `src/app/product/create/create.page.ts` (baris 178–187)
  - `src/app/product/edit/edit.page.ts` (baris 220–229)
- **Bukti Kode:**
  - `profile.page.ts` memanggil `this.setup()` di `ngOnInit()` (baris 47) sekaligus di `ionViewWillEnter()` (baris 51), sehingga setiap kunjungan awal menembak 2x `cekKoneksi()` + 2x `refreshUserData()` secara bersamaan.
  - `captureImage()` di ketiga halaman memanggil `await Camera.getPhoto(...)` tanpa `try/catch`, dan meng-hardcode prefix `'data:image/png;base64,'` padahal format output kamera umumnya JPEG (`image.format`).
- **Akar Masalah & Dampak:**
  Jika pengguna menekan tombol Batal (Cancel) saat modal kamera/file terbuka, Capacitor melempar error (`"User cancelled photos app"`) yang menjadi unhandled promise rejection di console.
- **Rekomendasi Perbaikan:**
  Hapus pemanggilan `this.setup()` dari `ngOnInit()` di `ProfilePage` (cukup di `ionViewWillEnter()`). Bungkus `Camera.getPhoto()` dengan `try/catch` dan gunakan `const mime = image.format ? 'image/' + image.format : 'image/jpeg';`.

---

### BUG-27 — Konflik Peer Dependency Mayor `@capacitor/camera@^9.0.0` dengan `@capacitor/core@^8.6.3`
- **Lokasi:**
  - `package.json` (baris 24–29, 43)
  - `node_modules/@capacitor/camera/package.json` (baris 73–75)
- **Bukti Kode:**
  - `package.json:25-26`: `"@capacitor/camera": "^9.0.0"` terpasang bersama `"@capacitor/core": "^8.6.3"` dan `"@capacitor/cli": "8.5.2"`.
  - `node_modules/@capacitor/camera/package.json:73-75`: `"peerDependencies": { "@capacitor/core": ">=9.0.0" }`.
- **Akar Masalah & Dampak:**
  Menjalankan `npm install` di lingkungan baru akan gagal dengan error `ERESOLVE unable to resolve dependency tree`, dan kompilasi native Android/iOS via Capacitor 8 berisiko gagal karena ketidakcocokan API/ABI plugin versi 9.
- **Rekomendasi Perbaikan:**
  Selaraskan versi `@capacitor/camera` ke versi `^8.0.0` agar cocok dengan `@capacitor/core` v8 (atau upgrade seluruh paket `@capacitor/*` ke v9 secara serentak).

---

## 4. LOW — Ketidaksesuaian UI Minor & Edge Cases

### BUG-28 — Judul Halaman Edit Salah (`Tambah Produk`), Binding `[disabled]` Tidak Lengkap, & Flash Teks Kosong Saat Loading
- **Lokasi:**
  - `src/app/product/edit/edit.page.html` (baris 106, 113, 207)
  - `src/app/product/create/create.page.html` (baris 101)
  - `src/app/profile/profile.page.html` (baris 71–75, 145)
  - `src/app/dashboard/dashboard.page.html` (baris 116)
  - `src/app/transactionhistory/detail/detail.page.html` (baris 17)
  - `src/app/order/order.page.html` (baris 25) & `src/app/location/location.page.html` (baris 16)
- **Temuan Terverifikasi:**
  1. `edit.page.html:106, 113` masih menampilkan `<ion-title>Tambah Produk</ion-title>` alih-alih `"Ubah Produk"`.
  2. `profile.page.html:71` memasang `[disabled]="offlineMode || isLoading"` pada `<ion-radio-group>` (berdasarkan `node_modules/@ionic/core/dist/types/components.d.ts:9232-9239`, `IonRadioGroup` tidak memiliki properti `disabled`), sementara `<ion-radio value="external">` (baris 72) tidak memiliki `[disabled]`, dan tombol "Change password" (baris 145) tidak menyertakan `|| isLoading`.
  3. Tombol "Ambil Foto" pada `create.page.html:101` dan `edit.page.html:207` lupa diberi `[disabled]="isLoading"`.
  4. `dashboard.page.html:116` lupa menambahkan `&& !(isLoading && isFirstLoading)` seperti pada baris 164, sehingga teks `"Belum ada produk terjual"` berkedip sesaat saat loading awal.
  5. `transactionhistory/detail/detail.page.html:17` tidak punya status `isLoading`, sehingga teks `"Data tidak ditemukan."` selalu berkedip muncul saat data transaksi sedang diambil dari server.
  6. Condensed header iOS di `order.page.html:25` (`order`) dan `location.page.html:16` (`location`) belum konsisten dengan judul utama (`Transaksi Baru` / `Lokasi Toko`).

---

### BUG-29 — Edge Cases Backend & Frontend (`formatDate`, Payload Objek Tunggal `add_transaction.php`, URL Lokal Fiktif, & Cleanup Lifecycle)
- **Lokasi:**
  - `src/app/transactionhistory/transactionhistory.page.ts` (baris 225–236) & `src/app/transactionhistory/detail/detail.page.ts` (baris 58–70)
  - `web_service/add_transaction.php` (baris 80–118)
  - `web_service/register.php` (baris 91, 108) & `web_service/image_helper.php` (baris 176–182)
  - `src/app/app.component.ts` (baris 21, 288, 306–318)
  - `src/index.html` (baris 6), `capacitor.config.ts` (baris 6, 9), `src/app/dashboard/dashboard.page.ts` (baris 45)
  - Halaman ber-timer `interval(5000)`: `LoginPage`, `DashboardPage`, `ProductPage`, `TransactionhistoryPage`, `ProfilePage`, `LocationPage`
- **Temuan Terverifikasi:**
  1. **`formatDate(tanggal)` tanpa guard null:** Memanggil `tanggal.split(' ')` langsung akan melempar `TypeError` jika field `tanggal` kosong/null.
  2. **Payload objek tunggal di `add_transaction.php:80-118`:** Jika client mengirim JSON `{"user_id": 1, "items": {"product_id": 1, "quantity": 5}}` (bukan dibungkus array `[...]`), `is_array()` bernilai `true` dan `array_values()` mengubahnya menjadi `[1, 5]` sehingga API keliru memproses pembelian 1x produk ID 1 dan 1x produk ID 5.
  3. **URL foto lokal fiktif di `register.php:108`:** Jika registrasi mengirim `url_type = 'local'` tanpa `profile_picture`, `resolveProfileUrl()` tetap mengembalikan URL `.../simobile/assets/profile/{id}.jpg` meskipun file gambar tidak pernah ada di disk (404).
  4. **Splash timer tidak terpakai di `app.component.ts:21, 288, 306-318`:** `showSplash` sudah di-hardcode `false`, tetapi `startTimer()` tetap menjalankan `interval(1500)` dan `splashScreenAnim()` tetap mencari `.splash-content` yang tidak ada di DOM.
  5. **Tidak ada `ngOnDestroy()` pada 6 halaman dengan `interval(5000)`:** Meskipun sudah ada `ionViewWillLeave()`, menambahkan `ngOnDestroy()` sebagai pengaman cadangan mencegah timer bocor apabila komponen dihancurkan tanpa transisi leave Ionic.
  6. **Minor metadata & duplikasi DI:** `<title>Ionic App</title>` di `src/index.html:6`, `appId: 'io.ionic.starter'` & `appName: 'uts'` di `capacitor.config.ts:6,9`, serta injeksi ganda `ProductService` (`productservice` & `productService`) di constructor `dashboard.page.ts:45`.

---

## Urutan Prioritas Perbaikan yang Disarankan

1. **Prioritas 1 (Keamanan & Transaksi Inti):**
   - `BUG-04` (cabut & rotasi kredensial DB dari `connection.php`), `BUG-03` (implementasi token autentikasi API).
   - `BUG-01`, `BUG-02`, `BUG-05`, `BUG-06` (perbaiki alur `CartPage`, checkout async, dan konsistensi `is_completed`).
2. **Prioritas 2 (Fitur Rusak & Crash Nyata):**
   - `BUG-07` & `BUG-08` (perbaiki penanganan foto `local` di Profil & Edit Produk).
   - `BUG-09` (perbaiki `routerLink` mati `/detail-product/...` dan `/transactionhistory/add`).
   - `BUG-10`, `BUG-11`, `BUG-13`, `BUG-14`, `BUG-15`, `BUG-16`, `BUG-17` (crash offline login, loading macet, auth guard & kebersihan sesi, regex search, Zoneless CD, detail produk refresh & stok order).
3. **Prioritas 3 (Stabilitas Offline, Data, & UI):**
   - `BUG-12`, `BUG-18`, `BUG-19`, `BUG-20`, `BUG-21`, `BUG-22`, `BUG-23`, `BUG-24`, `BUG-25`, `BUG-26`, `BUG-27`.
4. **Prioritas 4 (Polish & Edge Cases):**
   - `BUG-28`, `BUG-29`.
