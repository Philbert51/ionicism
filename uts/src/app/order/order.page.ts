import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ProductService } from '../product-service';
import { TransactionService } from '../transaction-service';
import { CartService } from '../cart-service';
import { remove } from 'dexie';
import { interval, Subscription } from 'rxjs';

// halaman order, tempat memilih produk dan memasukkannya ke keranjang
@Component({
  selector: 'app-order',
  templateUrl: './order.page.html',
  styleUrls: ['./order.page.scss'],
  standalone: false,
})
export class OrderPage implements OnInit {

  // angular memberikan instance service yang dipakai bersama, jadi semua halaman memakai data yang sama
  // angular hands this page the shared service instances, so every page works on the same data
  constructor(private productService: ProductService,
    private transactionService: TransactionService,
    private cartService: CartService,
    private cdr: ChangeDetectorRef) { }
  offlineModeIntervalCheck: number = 5000; // ms
  offlineMode: boolean = false;
  timerSubscription: Subscription | undefined;


  // daftar produk yang tampil di layar, diganti hasil pencarian saat sedang mencari
  products: any[] = []; // list shown on screen, swapped for the search result while searching

  // array yang sama dengan milik service, bukan salinan
  transactions: any[] = []; // same array object as the service, not a copy


  // teks di kotak pencarian, terhubung dua arah dengan ngmodel
  searchQuery: string = ''; // text in the search box, two way bound with ngmodel

  // daftar lengkap disimpan terpisah supaya semua produk bisa dikembalikan saat pencarian dikosongkan
  originalProductList: any[] = []; // full list kept aside so clearing the search can bring everything back


  // ionic menyimpan halaman di cache, jadi fungsi ini hanya jalan sekali dan tidak di setiap kunjungan
  // isinya adalah referensi ke array milik service, bukan salinan
  // ionic caches this page, so this runs once and not on every visit
  // these are references to the service arrays, not copies
  ngOnInit() {
    //this.refreshData();
    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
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
        console.error(error.error?.message || error);
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    this.startTimer();
  }

  ionViewWillLeave() {
    this.timerSubscription?.unsubscribe(); // stop the timer when leaving the page
  }

  startTimer(){
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // kalau sebelumnya offline, sekarang online, maka muat ulang data
          if (this.offlineMode) {
            this.offlineMode = false;
            this.loadProducts();
            this.transactionService.loadCart();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // kalau sebelumnya online, sekarang offline, maka tampilkan pesan
          if (!this.offlineMode) {
            this.offlineMode = true;
            console.error('Koneksi terputus, masuk mode offline');
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  ionViewWillEnter() {
    this.cdr.markForCheck();
  }

  loadProducts() {
    this.productService.getAllProduct().subscribe(
      (response) => {
        this.productService.product = response as any[];
        this.originalProductList = this.productService.product;
        this.products = this.productService.product; // <-- langsung isi variabel untuk *ngFor
        //this.productsLength = this.getNotDeletedProductCount();
        this.cdr.detectChanges(); // <-- cdr dipasang di sini (di dalam subscribe)
        //this.saveToDB(this.originalProductList);
      },
      (error) => {
        console.error(error.error?.message || error);
      }
    );
  }
  // mengambil ulang referensi data dari service, juga dipanggil oleh tombol refresh
  refreshData() {
    this.products = this.productService.product;
    this.transactions = this.transactionService.transactions;
    this.originalProductList = this.productService.product;
  }


  // mengembalikan id transaksi yang belum selesai, dipakai oleh tautan tombol keranjang
  // peringatan: hasilnya 0 kalau tidak ada, dan tidak ada transaksi asli dengan id 0
  // returns the id of the unfinished transaction, the cart button link uses it
  // warning: returns 0 when there is none, and no real transaction has the id 0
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

  // mengembalikan jumlah yang dipilih di kartu produk, bukan stok
  // returns the quantity chosen on the product card, this is not the stock
  quantity(p_productId: number): number {
    // return jumlah;
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      if (p_productId == this.transactionService.cart.items[i].id) {
        return this.transactionService.cart.items[i].quantity;
      }
    }
    return 0;
  }

  // true kalau jumlah pilihan sudah mencapai stok, tombol tambah dinonaktifkan dengan ini
  // true when the chosen quantity reached the stock, the plus button is disabled with this
  isMaxed(p_productId: number): boolean {
    let p = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)
    let produkStok = p!!.stock;

    // kalau masih di bawah stok berarti satu lagi masih boleh dipilih
    // still below the stock means one more can be chosen
    if (qty < produkStok) return false;
    else return true;
  }

  // true kalau jumlah pilihan tinggal satu atau kurang, tombol kurang dinonaktifkan dengan ini
  isOne(p_productId: number): Boolean {
    let p = this.productService.getProductById(p_productId);
    let is1 = false; // hasil pemeriksaan, false sampai terbukti jumlahnya satu atau kurang
    let qty = this.quantity(p_productId)
    // hanya diperiksa kalau produknya ditemukan
    if (p != null) {
      if (qty < 1) {
        is1 = true;
      }
    }
    return is1;
  }

  // true kalau tidak ada transaksi yang belum selesai, tombol lihat keranjang dinonaktifkan dengan ini
  isCartEmpty(): Boolean {
    return this.transactionService.cart.items.length === 0; // keranjang kosong kalau tidak ada item di dalamnya
  }

  // memasukkan produk dengan jumlah pilihan ke keranjang aktif lalu mengurangi stoknya
  // kalau belum ada keranjang aktif maka dibuat dulu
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

  // menaikkan jumlah pilihan satu, tapi tidak boleh melebihi stok
  TambahQty(p_productId: number) {
    let p = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId)

    if (qty >= p!!.stock) return;

    let isInCart = false;
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      if (p_productId == this.transactionService.cart.items[i].id) {
        this.transactionService.cart.items[i].quantity++;
        this.transactionService.cart.items[i].subtotal =
          this.transactionService.cart.items[i].quantity * this.transactionService.cart.items[i].sellingPrice

        isInCart = true;
        break
      }
    }
    if (isInCart == false) {
      this.transactionService.cart.items.push({
        id: p_productId,
        purchasePrice: p!!.purchasePrice,
        sellingPrice: p!!.sellingPrice,
        quantity: 1,
        subtotal: p!!.sellingPrice
      })
    }
    console.log("+ ditekan")
    console.log(qty)
    this.transactionService.saveCart();
  }

  // menurunkan jumlah pilihan satu, tapi tidak boleh di bawah nol
  KurangQty(p_productId: number) {
    let p = this.productService.getProductById(p_productId);
    if (p != null) {
      let qty = this.quantity(p_productId)

      // jumlah hanya turun kalau masih di atas nol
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
        // tidak melakukan apa pun karena jumlah sudah nol
        qty = qty;
        this.removeProduk(p_productId);
        // tangani cart pada local storage, hapus item dari cart jika quantity = 0
      }
    }
    this.transactionService.saveCart();
  }


  // true kalau stok habis, tombol tambah ke keranjang dinonaktifkan dengan ini
  isStockEmpty(p_productId: number): Boolean {
    let p = this.productService.getProductById(p_productId);
    if (p!!.stock == 0) return true;
    else return false;
  }


  // dipanggil setiap tombol dilepas di kotak pencarian, daftar produk langsung disaring
  searchProduct() {
    // kotak pencarian kosong, jadi tampilkan semua produk lagi
    if (!this.searchQuery || this.searchQuery.trim() == '') {
      this.products = this.originalProductList;
    } else {
      // ada teks pencarian, jadi tampilkan hanya produk yang cocok
      this.products = this.productService.searchProduct(this.searchQuery);
    }
  }
  removeProduk(p_productId: number) {
    let items = this.productService.getProductById(p_productId);


    // hanya lanjut kalau items dan transaksinya ada
    if (items != null) {
      // cari baris items yang akan dihapus
      for (let i = 0; i < this.transactionService.cart.items.length; i++) {
        // service hanya dipanggil kalau itemsnya benar benar ada di keranjang ini
        // only call the service when the product really is in this cart
        if (this.transactionService.cart.items[i].id == p_productId) {
          this.transactionService.deleteitems(p_productId);
          this.transactionService.saveCart();
        }

      }


      // hanya untuk debug
      console.log(this.transactionService.cart); // debug output only
    }
  }
}
