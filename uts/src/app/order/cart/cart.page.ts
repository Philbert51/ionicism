import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../product-service';
import { TransactionService } from '../../transaction-service';
import { Router } from '@angular/router';
import { interval, Subscription } from 'rxjs';

// halaman keranjang, menampilkan isi keranjang dari transactionService.cart (localStorage) hingga dikonfirmasi ke server
@Component({
  selector: 'app-cart',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  standalone: false,
})
export class CartPage implements OnInit {

  // id transaksi peninggalan alur lama (sebelumnya dibaca dari parameter route, kini tidak dipakai untuk memuat keranjang)
  id: number | any = null;

  // referensi ke daftar seluruh produk dari ProductService
  products: any[] = [];

  // referensi ke array transaksi milik TransactionService (bukan salinan)
  transactions: any[] = [];

  listOfProducts: any[] = []; // referensi ke cart.items yang dirender di template (*ngFor)
  detailProducts: any[] = []; // objek detail produk (nama, gambar, dll.) sejajar dengan urutan listOfProducts karena template membacanya berdasarkan indeks
  total: number = 0; // total harga seluruh item di keranjang, dihitung ulang oleh refreshCart

  offlineModeIntervalCheck: number = 5000; // interval pengecekan koneksi ke server dalam milidetik (5 detik)
  offlineMode: boolean = false; // penanda status offline; true menyembunyikan daftar produk dan menampilkan pesan offline
  timerSubscription: Subscription | undefined; // menyimpan subscription interval pengecekan koneksi agar bisa dihentikan saat keluar halaman

  cart: any; // referensi ke objek keranjang aktif dari transactionService.cart (dimuat dari localStorage)
  cartProducts: any[] = []; // referensi ke daftar item (cart.items) pada keranjang aktif

  isLoading: boolean = false; // penanda status penyimpanan data keranjang

  // menyuntikkan ActivatedRoute, ProductService, TransactionService, ChangeDetectorRef untuk pembaruan tampilan, serta Router untuk navigasi setelah konfirmasi
  constructor(private route: ActivatedRoute,
    private productService: ProductService,
    private transactionService: TransactionService,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) { }

  // dijalankan sekali saat halaman dibuat: mengambil referensi data service, memuat keranjang dari localStorage, lalu menghitung detail dan total
  ngOnInit() {
    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.inisialisasiKeranjang(); // memuat keranjang dari localStorage dan menyusun detail/total
        this.cdr.detectChanges(); // paksa deteksi perubahan agar tampilan segera terbarui
        this.startTimer(); // mulai timer pengecekan koneksi ke server
        // console.log("Koneksi ke server berhasil");
      },
      (error) => {
        this.offlineMode = true;
        // console.log("Tidak dapat terhubung ke server, mode offline aktif");
      }
    );
  }

  inisialisasiKeranjang() {
    // membaca id transaksi dari route, datang sebagai string
    // this.route.params.subscribe(params => {
    //   this.id = params['id'];
    // });

    // console.log(this.id)
    // // id 0 berarti tidak ada keranjang aktif, jadi beri tahu pengguna
    // if (this.id == 0) {
    //   alert("Keranjang masih kosong!");

    // }

    // ambil id pengguna yang sedang login dari localStorage untuk pengecekan log
    const userId = localStorage.getItem('loggedInUserId') ?? ''
    console.log(userId)
    // simpan referensi ke data transaksi dan produk dari service (bukan salinan)
    this.transactions = this.transactionService.transactions;
    this.products = this.productService.product;

    // mencari keranjang ini dari id nya, tidak ketemu kalau id nya 0
    //let t = this.transactionService.getTransactionById(this.id);


    // array yang sama dengan milik transaksi, jadi barang yang dihapus di service ikut hilang dari daftar ini
    // if (t != null) {
    //   this.listOfProducts = t.items;
    //   console.log(this.listOfProducts);
    // }


    // mengisi detail items dan total dari barang yang ditemukan di atas
    // this.refreshCart();
    //   this.loadCart();

    // muat data keranjang terbaru dari localStorage ke transactionService.cart
    this.transactionService.loadCart();

    // ikat properti lokal halaman ke objek keranjang dan daftar item milik service
    this.cart = this.transactionService.cart;
    this.cartProducts = this.cart.items;

    this.listOfProducts = this.cart.items;

    // susun detail produk dan hitung total harga seluruh isi keranjang
    this.refreshCart();
    this.cdr.detectChanges(); // paksa deteksi perubahan agar tampilan segera terbarui
  }

  ionViewWillLeave() {
    // hentikan timer pengecekan koneksi saat meninggalkan halaman agar tidak menumpuk interval
    if (this.timerSubscription) {
      this.timerSubscription.unsubscribe();
    }
  }

  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline tapi sekarang bisa terhubung, matikan mode offline dan muat ulang data produk dari server
          if (this.offlineMode) {
            this.offlineMode = false;
            this.inisialisasiKeranjang();
            this.cdr.detectChanges(); // paksa deteksi perubahan agar tampilan segera terbarui
          }
        },
        (error) => {
          // jika sebelumnya online tapi sekarang tidak bisa terhubung, aktifkan mode offline
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges(); // paksa deteksi perubahan agar tampilan segera terbarui
          }
        }
      );
    });
  }

  // dipanggil setiap kali halaman akan tampil, menandai komponen agar Angular memeriksa ulang tampilan
  ionViewWillEnter() {
    this.cdr.markForCheck();
  }
  // menyusun ulang detail produk dan total harga dari isi transactionService.cart.items
  // detail diisi dengan urutan yang sama dengan daftar item karena template membacanya berdasarkan indeks
  refreshCart() {
    // kosongkan dulu supaya tidak menumpuk dengan hasil perhitungan sebelumnya
    this.detailProducts = [];
    this.total = 0;

    // untuk setiap item di keranjang, ambil detail produknya dari ProductService dan jumlahkan subtotalnya ke total
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      let product = this.productService.getProductById(this.transactionService.cart.items[i].id);
      this.detailProducts.push(product);
      this.total += this.transactionService.cart.items[i].subtotal;
    }
  }


  // mengambil jumlah produk ini di dalam cartProducts, atau 0 kalau tidak ada di keranjang
  quantity(p_productId: number): number {
    for (let i = 0; i < this.cartProducts.length; i++) {
      if (p_productId == this.cartProducts[i].id) {
        return this.cartProducts[i].quantity;
      }
    }
    return 0;
  }

  // mengembalikan true jika jumlah produk di keranjang tinggal satu atau kurang, dipakai untuk menonaktifkan tombol kurang (-)
  isOne(p_productId: number): Boolean {
    let items = this.productService.getProductById(p_productId);
    let is1 = false; // hasil pemeriksaan, false sampai terbukti jumlahnya satu atau kurang
    if (items != null) {
      for (let i = 0; i < this.cartProducts.length; i++) {
        if (this.cartProducts[i].id == p_productId) {
          if (this.cartProducts[i].quantity <= 1) {
            is1 = true;
            break;
          }
        }
      }
    }
    return is1;
  }

  // mengembalikan true jika jumlah produk di keranjang sudah mencapai atau melebihi stok tersedia, dipakai untuk menonaktifkan tombol tambah (+)
  isMaxed(p_productId: number): Boolean {
    let items = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId);
    if (items != null) {
      // jika jumlah di keranjang masih di bawah stok, masih boleh ditambah
      if (qty < items.stock) {
        return false;
      }
      else {
        return true;
      }
    }
    return false;
  }

  // menambah jumlah produk sebanyak 1 di transactionService.cart.items (maksimal sesuai stok), memperbarui subtotal/total, lalu menyimpan ke localStorage
  // stok produk tidak dikurangi langsung di sini karena pengurangan stok dilakukan oleh backend saat konfirmasi transaksi
  plus(p_productId: number) {
    let item = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)

    // hentikan jika jumlah di keranjang sudah mencapai atau melebihi stok tersedia
    if (qty >= item.stock) return;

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
        purchasePrice: item.purchasePrice,
        sellingPrice: item.sellingPrice,
        quantity: 1,
        subtotal: item.sellingPrice
      })
    }
    // hitung ulang detail dan total harga, lalu simpan perubahan keranjang ke localStorage
    this.refreshCart();
    this.transactionService.saveCart();
  }

  // mengurangi jumlah produk sebanyak 1 di cartProducts (menghapus baris jika jumlah tinggal 1 atau kurang), lalu memperbarui total dan menyimpan ke localStorage
  // stok produk tidak diubah di sini karena pengurangan stok baru dilakukan oleh backend saat konfirmasi transaksi
  min(p_productId: number) {
    let items = this.productService.getProductById(p_productId);
    if (items != null) {
      // cari baris produk yang sesuai di dalam keranjang
      for (let i = 0; i < this.cartProducts.length; i++) {
        if (this.cartProducts[i].id == p_productId) {
          // jika jumlah masih di atas 1, kurangi 1 dan hitung ulang subtotal; jika tidak, hapus baris dari keranjang
          if (this.cartProducts[i].quantity > 1) {
            this.cartProducts[i].quantity--;
            this.cartProducts[i].subtotal = this.cartProducts[i].quantity * this.cartProducts[i].sellingPrice;

          }
          else {
            this.cartProducts.splice(i, 1);
          }
          break;
        }
      }
      // hitung ulang total dan detail produk setelah jumlah berubah, lalu simpan keranjang ke localStorage
      this.refreshCart();
      this.transactionService.saveCart();
    }
  }

  // metode peninggalan alur lama: mengembalikan jumlah produk pada transaksi lokal berdasarkan this.id, atau 0 jika tidak ditemukan
  checking(p_productId: number): number {
    // let items = this.productService.getProductById(p_productId); // not used in this method
    let itemsQtyInTransaction = 0; // jumlah di keranjang, mulai dari nol
    let transaksi = this.transactionService.getTransactionById(this.id);
    if (transaksi != null) {
      for (let i = 0; i < transaksi.items.length; i++) {
        if (transaksi.items[i].id == p_productId) {
          itemsQtyInTransaction = transaksi.items[i].quantity;
        }
      }
    }
    return itemsQtyInTransaction;
  }

  // menghapus satu produk dari keranjang aktif (transactionService.cart.items) melalui service lalu menyimpannya ke localStorage
  // stok produk tidak diubah di sini karena pengurangan stok baru ditangani oleh backend saat konfirmasi transaksi
  removeProduk(p_productId: number) {
    let items = this.productService.getProductById(p_productId);
    this.transactionService.saveCart();

    // hanya lanjut kalau data produk ditemukan di ProductService
    if (items != null) {
      // cari baris produk yang akan dihapus di dalam cartProducts
      for (let i = 0; i < this.cartProducts.length; i++) {
        // panggil service untuk menghapus item jika produk benar-benar ada di keranjang, lalu simpan ke localStorage
        if (this.cartProducts[i].id == p_productId) {
          this.transactionService.deleteitems(p_productId);
          this.transactionService.saveCart();
        }

      }

      // hitung ulang total dan detail produk karena jumlah item di keranjang berkurang
      this.refreshCart();

      // output log keranjang hanya untuk kebutuhan debug
      console.log(this.cart);
    }
  }

  // mengonfirmasi isi keranjang dengan mengirim data transaksi ke server melalui API addTransaction
  // pengurangan stok produk ditangani oleh backend saat transaksi berhasil disimpan
  confirmTransaction() {
    // let t = this.transactionService.getTransactionById(this.id) // transaksi keranjang ini, bisa null
    // if (t != null) {
    //   // hanya bisa dikonfirmasi kalau keranjang punya isi
    //   if (t.items.length != 0) {
    //     // service menjumlahkan subtotal dan menandai transaksi selesai
    //     this.transactionService.confirmTransaction(this.id, this.listOfProducts);
    //     alert("Berhasil menambahkan transaksi");
    //   }
    //   else {
    //     alert("Keranjang masih kosong!");
    //   }
    // }
    // hentikan proses jika keranjang masih kosong
    this.isLoading = true; // aktifkan spinner pemuatan saat mengonfirmasi transaksi
    if (this.cartProducts.length == 0) {
      alert("Keranjang masih kosong");
      return;
    }

    // susun daftar item sesuai format payload API (product_id dan quantity)
    let items = []

    for (let i = 0; i < this.cartProducts.length; i++) {
      items.push({
        product_id: this.cartProducts[i].id,
        quantity: this.cartProducts[i].quantity
      })
    }

    // ubah daftar item menjadi string JSON dan ambil id pengguna yang sedang login dari localStorage
    const itemsInString = JSON.stringify(items);
    const userId = localStorage.getItem('loggedInUserId') ?? ''
    // kirim transaksi ke backend melalui API addTransaction (backend sekaligus mengurangi stok produk)
    this.transactionService.addTransaction(userId, itemsInString).subscribe(
      (response) => {
        alert("Transaksi berhasil ditambah");

        // for (let i = 0; i < this.cartProducts.length; i++) {
        //   let p = this.productService.getProductById(this.cartProducts[i].id)
        //   const newStock = p.stock - this.cartProducts[i].quantity;
        //   this.productService.updateProduct(
        //     this.cartProducts[i].id,
        //     p.name,
        //     p.description,
        //     newStock,
        //     this.cartProducts[i].sellingPrice,
        //     this.cartProducts[i].purchasePrice,
        //     p.imageUrl,
        //     p.kategori,
        //     p.urlType).subscribe(response => {
        //       alert("Product berhasil diupdate");
        //     })
        // }

        // hapus data keranjang dari localStorage setelah transaksi tersimpan di server
        localStorage.removeItem('cart');

        // reset objek keranjang aktif di service ke kondisi kosong
        this.transactionService.cart = {
          tanggal: new Date(),
          totalTransaksi: 0,
          items: []
        };

        // kosongkan daftar item lokal, hitung ulang ringkasan keranjang, dan perbarui tampilan
        this.cartProducts = [];
        this.refreshCart();
        this.isLoading = false; // matikan spinner pemuatan karena proses konfirmasi selesai
        // arahkan pengguna ke halaman riwayat transaksi
        this.router.navigate(['/transactionhistory']);
      }, error => {
        // tampilkan pesan gagal dan catat detail error jika pengiriman ke API bermasalah
        alert("Tambah transaksi gagal");
        this.isLoading = false; // matikan spinner pemuatan karena proses konfirmasi selesai
        this.cdr.detectChanges();
        console.log(error);
      }

    )


  }
}
