import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ProductService } from '../product-service';
import { TransactionService } from '../transaction-service';
import { CartService } from '../cart-service';
import { remove } from 'dexie';
import { interval, Subscription } from 'rxjs';

// halaman order, tempat memilih produk dan memasukkannya ke keranjang (disimpan di transactionService.cart dan localStorage)
@Component({
  selector: 'app-order',
  templateUrl: './order.page.html',
  styleUrls: ['./order.page.scss'],
  standalone: false,
})
export class OrderPage implements OnInit {

  // angular menyuntikkan instance service bersama (produk, transaksi/keranjang, cart) dan ChangeDetectorRef untuk pembaruan tampilan manual
  constructor(private productService: ProductService,
    private transactionService: TransactionService,
    private cartService: CartService,
    private cdr: ChangeDetectorRef) { }
  offlineModeIntervalCheck: number = 5000; // interval pengecekan koneksi ke server dalam milidetik (5 detik)
  offlineMode: boolean = false; // penanda status offline; true menyembunyikan daftar produk dan menampilkan pesan offline
  timerSubscription: Subscription | undefined; // menyimpan subscription interval pengecekan koneksi agar bisa dihentikan saat keluar halaman


  // daftar produk yang tampil di layar, diganti hasil pencarian saat pengguna mengetik di kotak pencarian
  products: any[] = [];

  // referensi array transaksi dari transactionService (diisi di refreshData dan dibaca oleh activeTransactionId)
  transactions: any[] = [];


  // teks di kotak pencarian, terhubung dua arah dengan ngModel
  searchQuery: string = '';

  // daftar lengkap produk dari server, disimpan terpisah supaya semua produk bisa dikembalikan saat pencarian dikosongkan
  originalProductList: any[] = [];

  isLoading: boolean = true; // penanda status pemuatan data, digunakan untuk menampilkan spinner saat memuat produk dari server


  // dijalankan sekali saat halaman pertama kali dibuat (ionic menyimpan halaman di cache); pemuatan data dan cek koneksi kini dilakukan di ionViewWillEnter
  ngOnInit() {
    //this.refreshData();
    // cek koneksi dulu
  }

  // dipanggil saat pengguna meninggalkan halaman, menghentikan timer pengecekan koneksi agar tidak terjadi memory leak
  ionViewWillLeave() {
    this.timerSubscription?.unsubscribe(); // hentikan timer pengecekan koneksi saat keluar halaman
  }

  // memulai pengecekan koneksi berkala setiap 5 detik (offlineModeIntervalCheck) untuk memantau perubahan status online/offline
  startTimer(){
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      // kirim permintaan cek koneksi ke server pada setiap interval
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // kalau sebelumnya offline lalu kembali online, matikan mode offline dan muat ulang produk serta keranjang dari localStorage
          if (this.offlineMode) {
            this.offlineMode = false;
            this.loadProducts();
            this.transactionService.loadCart();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // kalau sebelumnya online lalu gagal terhubung, aktifkan mode offline dan perbarui tampilan
          if (!this.offlineMode) {
            this.offlineMode = true;
            console.error('Koneksi terputus, masuk mode offline');
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  // dipanggil setiap kali halaman akan tampil: mengecek koneksi, memuat kategori dan produk dari server, memuat keranjang dari localStorage, lalu memulai timer
  ionViewWillEnter() {
    this.isLoading = true; // aktifkan spinner pemuatan saat halaman akan tampil
    // pastikan server dapat dijangkau terlebih dahulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        // ambil daftar kategori terlebih dahulu, lalu muat daftar produk dan isi keranjang dari localStorage
        this.productService.getAllCategory().subscribe(
          (response) => {
            this.loadProducts();
            this.transactionService.loadCart();
          },
          (error) => {
            console.error(error.error?.message || error);
            this.cdr.detectChanges();
          },
        );
      },
      (error) => {
        // jika gagal terhubung ke server, aktifkan tampilan mode offline
        console.error(error.error?.message || error);
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    // mulai timer pengecekan koneksi berkala dan tandai tampilan untuk dicek ulang
    this.startTimer();
    this.cdr.markForCheck();
  }

  // mengambil seluruh data produk dari server melalui ProductService dan menyimpannya ke properti halaman
  loadProducts() {
    this.productService.getAllProduct().subscribe(
      (response) => {
        // simpan hasil API ke service, daftar asli (untuk reset pencarian), dan daftar yang tampil di layar
        this.productService.product = response as any[];
        this.originalProductList = this.productService.product;
        this.products = this.productService.product; // langsung isi variabel yang dirender oleh *ngFor
        //this.productsLength = this.getNotDeletedProductCount();
        this.isLoading = false; // hentikan spinner pemuatan karena data sudah siap ditampilkan
        this.cdr.detectChanges(); // paksa deteksi perubahan di dalam subscribe agar tampilan segera terbarui
        //this.saveToDB(this.originalProductList);
      },
      (error) => {
        console.error(error.error?.message || error);
      }
    );
  }
  // menyinkronkan ulang referensi data produk dan transaksi dari service ke properti halaman
  refreshData() {
    this.products = this.productService.product;
    this.transactions = this.transactionService.transactions;
    this.originalProductList = this.productService.product;
  }


  // mengembalikan id transaksi yang belum selesai dari array transactions, dipakai untuk parameter rute tombol "Lihat Keranjang"
  // catatan: mengembalikan 0 kalau tidak ada transaksi aktif di array transactions (kini keranjang disimpan di transactionService.cart)
  activeTransactionId(): number {
    let id = 0; // id transaksi aktif, tetap 0 kalau tidak ada

    // periksa semua transaksi untuk mencari yang belum selesai
    for (let i = 0; i < this.transactions.length; i++) {
      if (this.transactions[i].isCompleted == false) {
        id = this.transactions[i].id
      }
    }
    return id;
  }

  // mengembalikan jumlah produk yang sudah masuk ke transactionService.cart.items (bukan stok), atau 0 jika belum ada di keranjang
  quantity(p_productId: number): number {
    // return jumlah;
    // cari produk berdasarkan id di dalam daftar item keranjang
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      if (p_productId == this.transactionService.cart.items[i].id) {
        return this.transactionService.cart.items[i].quantity;
      }
    }
    return 0;
  }

  // mengembalikan true jika jumlah produk di keranjang sudah mencapai atau melebihi stok, dipakai untuk menonaktifkan tombol tambah (+)
  isMaxed(p_productId: number): boolean {
    let p = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)
    let produkStok = p!!.stock;

    // kalau jumlah di keranjang masih di bawah stok, masih boleh ditambah
    if (qty < produkStok) return false;
    else return true;
  }

  // mengembalikan true jika jumlah produk di keranjang kurang dari 1 (yaitu 0), dipakai untuk menonaktifkan tombol kurang (-)
  isOne(p_productId: number): Boolean {
    let p = this.productService.getProductById(p_productId);
    let is1 = false; // hasil pemeriksaan, false sampai terbukti jumlah di keranjang kurang dari 1
    let qty = this.quantity(p_productId)
    // hanya diperiksa kalau produknya ditemukan di ProductService
    if (p != null) {
      if (qty < 1) {
        is1 = true;
      }
    }
    return is1;
  }

  // mengembalikan true jika belum ada item di transactionService.cart.items, dipakai untuk menonaktifkan tombol "Lihat Keranjang"
  isCartEmpty(): Boolean {
    return this.transactionService.cart.items.length === 0; // keranjang dianggap kosong kalau tidak ada item di dalamnya
  }

  // fungsi peninggalan alur lama untuk menghitung subtotal produk berdasarkan jumlah di keranjang
  // penambahan item ke keranjang kini dilakukan langsung lewat TambahQty dan pengurangan stok ditangani backend saat konfirmasi transaksi
  TambahKeKeranjang(p_productId: number, p_productPrice: number) {
    let p = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)
    let subtotal: number = p!!.sellingPrice * qty; // harga jual dikali jumlah pilihan

    // kurangi stok sebesar jumlah yang dimasukkan ke keranjang
    // if (qty <= p!!.stock) {
    //   p!!.stock -= qty;
    // }

    // // kalau jumlah pilihan melebihi sisa stok, turunkan jumlah pilihan menjadi sisa stok
    // if (qty > p!!.stock) {
    //   qty = p!!.stock;
    // }
  }

  // menambah jumlah produk sebanyak 1 di transactionService.cart.items (maksimal sesuai stok) lalu menyimpannya ke localStorage
  // stok produk tidak dikurangi langsung di sini karena pengurangan stok dilakukan backend saat konfirmasi transaksi
  TambahQty(p_productId: number) {
    let p = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)

    // hentikan jika jumlah di keranjang sudah mencapai atau melebihi stok tersedia
    if (qty >= p!!.stock) return;

    let isInCart = false; // penanda apakah produk sudah ada di dalam keranjang
    // cari produk di keranjang; jika sudah ada, naikkan quantity dan hitung ulang subtotalnya
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      if (p_productId == this.transactionService.cart.items[i].id) {
        this.transactionService.cart.items[i].quantity++;
        this.transactionService.cart.items[i].subtotal =
          this.transactionService.cart.items[i].quantity * this.transactionService.cart.items[i].sellingPrice

        isInCart = true;
        break
      }
    }
    // jika produk belum ada di keranjang, tambahkan sebagai item baru dengan quantity awal 1
    if (isInCart == false) {
      this.transactionService.cart.items.push({
        id: p_productId,
        purchasePrice: p!!.purchasePrice,
        sellingPrice: p!!.sellingPrice,
        quantity: 1,
        subtotal: p!!.sellingPrice
      })
    }
    // log untuk debugging saat tombol tambah ditekan
    console.log("+ ditekan")
    console.log(qty)
    // simpan perubahan keranjang ke localStorage
    this.transactionService.saveCart();
  }

  // mengurangi jumlah produk sebanyak 1 di transactionService.cart.items, menghapus item jika mencapai 0, lalu menyimpan ke localStorage
  // stok produk tidak diubah di sini karena pengurangan stok baru dilakukan backend saat konfirmasi transaksi
  KurangQty(p_productId: number) {
    let p = this.productService.getProductById(p_productId);
    if (p != null) {
      let qty = this.quantity(p_productId)

      // jumlah hanya dikurangi kalau masih di atas nol
      if (qty > 0) {
        for (let i = 0; i < this.transactionService.cart.items.length; i++) {
          if (p_productId == this.transactionService.cart.items[i].id) {
            this.transactionService.cart.items[i].quantity--;
            this.transactionService.cart.items[i].subtotal =
              this.transactionService.cart.items[i].quantity * this.transactionService.cart.items[i].sellingPrice
          }
          // kalau jumlahnya sudah nol, hapus produk dari keranjang
          if (this.transactionService.cart.items[i].quantity == 0) {
            this.removeProduk(p_productId);
          }
        }
      }
      else {
        // jika jumlah sudah nol atau kurang, pastikan item dihapus dari keranjang
        qty = qty;
        this.removeProduk(p_productId);
        // tangani cart pada local storage, hapus item dari cart jika quantity = 0
      }
    }
    // simpan kondisi keranjang terbaru ke localStorage
    this.transactionService.saveCart();
  }


  // mengembalikan true jika stok produk habis (0)
  isStockEmpty(p_productId: number): Boolean {
    let p = this.productService.getProductById(p_productId);
    if (p!!.stock == 0) return true;
    else return false;
  }


  // dipanggil setiap tombol keyboard dilepas di kotak pencarian, langsung menyaring daftar produk yang tampil
  searchProduct() {
    // kotak pencarian kosong, jadi tampilkan semua produk lagi dari daftar asli
    if (!this.searchQuery || this.searchQuery.trim() == '') {
      this.products = this.originalProductList;
    } else {
      // ada teks pencarian, jadi tampilkan hanya produk yang namanya cocok
      this.products = this.productService.searchProduct(this.searchQuery);
    }
  }
  // menghapus satu produk dari transactionService.cart.items dan menyimpannya ke localStorage (tanpa mengubah stok produk)
  removeProduk(p_productId: number) {
    let items = this.productService.getProductById(p_productId);


    // hanya lanjut kalau data produk ditemukan di ProductService
    if (items != null) {
      // cari baris item yang sesuai di dalam keranjang untuk dihapus
      for (let i = 0; i < this.transactionService.cart.items.length; i++) {
        // hapus item melalui service dan perbarui localStorage jika produk benar-benar ada di keranjang
        if (this.transactionService.cart.items[i].id == p_productId) {
          this.transactionService.deleteitems(p_productId);
          this.transactionService.saveCart();
        }

      }


      // output log keranjang hanya untuk kebutuhan debug
      console.log(this.transactionService.cart);
    }
  }
}
