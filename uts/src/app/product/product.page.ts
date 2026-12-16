import { Component, OnInit } from '@angular/core';
import { ProductService } from '../product-service';
import { Router } from '@angular/router';
import { AccountService } from '../account-service';
import { AnimationController } from '@ionic/angular';
import { ChangeDetectorRef } from '@angular/core';
import { Dexieservice } from '../dexieservice';
import { interval, Subscription } from 'rxjs';

// halaman daftar produk dengan pencarian, tombol hapus, dan dukungan mode offline (Dexie)
@Component({
  selector: 'app-product',
  templateUrl: './product.page.html',
  styleUrls: ['./product.page.scss'],
  standalone: false,
})
export class ProductPage implements OnInit {
  offlineModeIntervalCheck: number = 5000; // jeda waktu pengecekan koneksi ke server secara berkala dalam milidetik (5 detik)

  products: any[] = []; // daftar produk yang tampil, diganti hasil pencarian saat sedang mencari
  originalProductList: any[] = []; // daftar lengkap disimpan terpisah supaya semua produk bisa dikembalikan saat pencarian dikosongkan
  searchQuery: string = ''; // teks di kotak pencarian, terhubung dua arah ke input
  productsLength: number = 0; // jumlah produk yang belum terhapus untuk label jumlah produk, dihitung lewat getNotDeletedProductCount dan dikurangi saat menghapus

  offlineMode: boolean = false; // true saat koneksi ke server gagal: menampilkan info offline, data dari Dexie, dan menonaktifkan aksi tambah/ubah/hapus
  timerSubscription: Subscription | undefined; // menyimpan langganan interval pengecekan koneksi agar bisa dihentikan saat keluar halaman

  // angular menyuntikkan service produk, router, account service, controller animasi, change detector, dan database lokal Dexie
  constructor(
    private productService: ProductService,
    private router: Router,
    private accountService: AccountService,
    private animCtrl: AnimationController,
    private cdr: ChangeDetectorRef,
    private dex: Dexieservice,
  ) { }

  isFirstLoading: boolean = true; // true sebelum data produk pertama kali tersedia, menahan tampilan daftar produk di template selama pemuatan awal
  isLoading: boolean = false; // true saat sedang memuat data dari server atau Dexie, menampilkan spinner di template

  // ionic menyimpan halaman di cache, jadi fungsi ini hanya jalan sekali saat komponen pertama kali dibuat
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi fungsi
    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }
  }

  // lifecycle ionic yang jalan setiap kali halaman akan tampil: memeriksa login, menampilkan cache sementara, mengecek koneksi (online ambil dari server, offline fallback ke Dexie), lalu memulai polling koneksi
  ionViewWillEnter() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi fungsi
    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }
    // jika ProductService sudah punya data dari kunjungan sebelumnya,
    // langsung tampilkan dulu agar tidak dianggap loading pertama kali
    if (this.productService.product.length > 0) {
      this.originalProductList = this.productService.product;
      this.products = this.productService.product;
      this.productsLength = this.getNotDeletedProductCount();
      this.isFirstLoading = false;
    }
    
    // aktifkan spinner loading dan paksa pembaruan tampilan sebelum mengecek koneksi
    this.isLoading = true;
    this.cdr.detectChanges();

    // cek koneksi ke server terlebih dahulu untuk menentukan mode online atau fallback offline
    this.productService.cekKoneksi().subscribe(
      (response) => {
        // koneksi berhasil: matikan mode offline, ambil daftar kategori, lalu muat daftar produk dari server
        this.offlineMode = false;
        this.productService.getAllCategory().subscribe(
          (response) => {
            // console.log(response);
            // simpan daftar kategori ke service lalu lanjut memuat daftar produk
            this.productService.kategori = response as any[];
            this.loadProducts();
          },
          (error) => {
            // matikan spinner dan catat pesan error di konsol jika gagal mengambil kategori
            this.isLoading = false;
            console.error(error.error?.message || error);
            this.cdr.detectChanges();
          },
        );
      },
      (error) => {
        // console.error(error);
        // koneksi gagal atau timeout: aktifkan mode offline dan ambil salinan produk terakhir dari database lokal Dexie
        this.offlineMode = true;
        this.dex.getAllProducts().then((data) => {
          // isi service dan daftar produk halaman dari data offline, hitung produk aktif, lalu matikan indikator loading
          this.productService.product = data;
          this.originalProductList = this.productService.product;
          this.products = this.productService.product;
          this.productsLength = this.getNotDeletedProductCount();
          this.isLoading = false;
          this.isFirstLoading = false;
          this.cdr.detectChanges();
        });
      },
    );
    // mulai timer pengecekan koneksi berkala selama halaman aktif
    this.startTimer();
  }


  // lifecycle ionic yang jalan saat pengguna meninggalkan halaman
  ionViewWillLeave() {
    // hentikan interval pengecekan koneksi agar tidak terjadi kebocoran memori (memory leak) di latar belakang
    this.timerSubscription?.unsubscribe();
  }

  // menjalankan polling koneksi berkala untuk mendeteksi perpindahan status online dan offline secara otomatis
  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    
    // jalankan pengecekan koneksi setiap offlineModeIntervalCheck milidetik
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      // console.clear();
      // cek koneksi ke server pada setiap tick interval
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // hanya muat ulang jika status sebelumnya offline dan kini kembali online; kalau sudah online tidak perlu dijalankan lagi
          if (this.offlineMode) {
            this.offlineMode = false;
            // sinkronkan ulang daftar kategori dan produk terbaru dari server
            this.productService.getAllCategory().subscribe(
              (response) => {
                this.productService.kategori = response as any[];
                this.loadProducts();
                this.cdr.detectChanges();
              },
              (error) => {
                // jika pengambilan kategori gagal, kembalikan status ke mode offline
                this.offlineMode = true;
                console.error(error.error.message);
              }
            );
          }
        },
        (error) => {
          // console.error(error);
          // hanya lakukan fallback Dexie jika status sebelumnya online lalu koneksi terputus; kalau sudah offline tidak perlu dijalankan lagi
          if (!this.offlineMode) {
            this.offlineMode = true;
            // ambil salinan produk terakhir dari database lokal Dexie untuk ditampilkan saat offline
            this.dex.getAllProducts().then((data) => {
              this.productService.product = data;
              this.originalProductList = this.productService.product;
              this.products = this.productService.product;
              this.productsLength = this.getNotDeletedProductCount();
              this.cdr.detectChanges();
            });
          }
        }
      );
    });
  }


  // mengambil seluruh daftar produk terbaru dari server, memperbarui tampilan, lalu menyimpannya ke Dexie sebagai cache offline
  loadProducts() {
    // aktifkan spinner dan perbarui tampilan sebelum permintaan ke server dikirim
    this.isLoading = true;
    this.cdr.detectChanges();

    this.productService.getAllProduct().subscribe(
      (response) => {
        // simpan hasil dari server ke service, daftar asli, dan daftar yang tampil di *ngFor, lalu hitung jumlah produk aktif
        this.productService.product = response as any[];
        this.originalProductList = this.productService.product;
        this.products = this.productService.product; // langsung isi variabel yang dipakai *ngFor
        this.productsLength = this.getNotDeletedProductCount();

        // matikan indikator loading karena data produk sudah berhasil dimuat
        this.isLoading = false;
        this.isFirstLoading = false;

        this.cdr.detectChanges(); // paksa pembaruan tampilan di dalam callback subscribe
        // simpan salinan daftar produk terbaru ke database lokal Dexie untuk fallback offline
        this.saveToDB(this.originalProductList);
      },
      (error) => {
        // matikan spinner dan perbarui tampilan jika permintaan daftar produk gagal
        this.isLoading = false;
        // console.error(error.error?.message || error);
        this.cdr.detectChanges(); // paksa pembaruan tampilan di dalam callback subscribe
      },
    );
  }

  // dipanggil setiap tombol dilepas di kotak pencarian, daftar produk langsung disaring
  searchProduct() {
    // kotak pencarian kosong atau hanya spasi, jadi tampilkan semua produk lagi
    if (!this.searchQuery || this.searchQuery.trim() == '') {
      this.products = this.originalProductList;
    } else {
      // ada teks pencarian, jadi tampilkan hanya produk yang namanya cocok
      this.products = this.productService.searchProduct(this.searchQuery);
    }
    // hitung ulang jumlah produk aktif sesuai hasil saringan dan tandai komponen agar diperiksa ulang tampilannya
    this.productsLength = this.getNotDeletedProductCount();
    this.cdr.markForCheck();
  }

  // menghitung jumlah produk yang belum ditandai terhapus (isDeleted === false) dari daftar products yang sedang tampil
  getNotDeletedProductCount(): number {
    let count = 0; // jumlah produk yang masih aktif, mulai dari nol
    for (let i = 0; i < this.products.length; i++) {
      // hanya produk yang belum terhapus yang dihitung
      if (this.products[i].isDeleted === false) {
        count++;
      }
    }
    return count;
  }

  // menghapus produk setelah pengguna menyetujui dialog konfirmasi, lengkap dengan animasi geser keluar
  deleteProduct(id: number) {
    // ambil elemen kartu produk berdasarkan id untuk diberi animasi geser ke kanan dan memudar
    const deletedCard = document.querySelector('#product' + id) as HTMLElement;
    const animation = this.animCtrl
      .create()
      .addElement(deletedCard)
      .duration(400)
      .fromTo('transform', 'translateX(0%)', 'translateX(80%)')
      .easing('ease-out')
      .fromTo('opacity', 1, -1)
      .easing('ease-in');

    // kotak konfirmasi, isi blok hanya jalan kalau pengguna memilih ok
    // tanda tanya sebelum name mencegah error kalau produk tidak ditemukan
    if (
      confirm(
        'Apakah Anda Yakin Ingin Menghapus ' +
        this.productService.getProductById(id)?.name +
        '?',
      )
    ) {
      // kurangi jumlah yang tampil karena produk akan ditandai terhapus
      this.productsLength--;
      // jalankan animasi terlebih dahulu, lalu kirim permintaan hapus ke server setelah animasi selesai
      animation.play().then(() => {
        this.productService.deleteProduct(id).subscribe(
          (response) => {
            // console.log(response);
            // beri tahu pengguna, muat ulang produk terbaru dari server (sekaligus perbarui cache Dexie), dan hapus elemen kartu dari DOM
            alert('Data Berhasil Dihapus!');
            this.loadProducts();
            deletedCard.remove();
          },
          (error) => {
            // console.error(error.error.message);
          },
        );
      });
    }
  }

  // menyimpan salinan daftar produk ke database lokal IndexedDB (Dexie) agar tetap bisa dibaca saat mode offline
  saveToDB(products: any[]){
    this.dex.saveProduct(products).then(()=>
    {
      console.log("data masuk")
    }).catch(error => {console.log("error: "+error)})
  }
  
}
