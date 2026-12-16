import { Component, OnInit } from '@angular/core';
import { TransactionService } from '../transaction-service';
import { ProductService } from '../product-service';
import { Router } from '@angular/router';
import { ChangeDetectorRef } from '@angular/core';
import { AccountService } from '../account-service';
import { interval, Subscription } from 'rxjs';
import { star } from 'ionicons/icons';
import { Dexieservice } from '../dexieservice';

// halaman dashboard, menampilkan ringkasan penjualan hari ini dan produk terlaris
@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.page.html',
  styleUrls: ['./dashboard.page.scss'],
  standalone: false,
})
export class DashboardPage implements OnInit {
  dashboardData: any; // menampung seluruh data ringkasan dashboard yang diterima dari server

  arrTodaysTransactions: any[] = []; // transaksi hari ini dari service

  todaysRevenue: number = 0; // total pendapatan hari ini
  todaysProfit: number = 0; // total keuntungan hari ini
  todaysTransactionNumber: number = 0; // jumlah transaksi hari ini
  todaysItemsSold: number = 0; // total jumlah item yang terjual hari ini
  todaysBestSellerProduct: any; // objek produk terlaris hari ini, kosong sampai ada data
  todaysBestSellerQty: number = 0; // jumlah terjual dari produk terlaris hari ini
  numOfProducts: number = 0; // jumlah produk yang belum terhapus
  bestSellerProduct: any; // objek produk terlaris sepanjang waktu, kosong sampai ada data
  bestSellerQty: number = 0; // jumlah terjual dari produk terlaris sepanjang waktu

  adaTodaysBestSeller: boolean = false; // true kalau ada produk terlaris hari ini
  adaAllTimeBestSeller: boolean = false; // true kalau ada produk terlaris sepanjang waktu

  username: string = ''; // nama pengguna yang login, diisi di constructor dari account service
 
  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined; // langganan timer rxjs untuk mengecek status koneksi secara berkala
  offlineModeIntervalCheck: number = 5000; // jeda waktu pengecekan koneksi otomatis dalam milidetik (5 detik)

  isFirstLoading: boolean = true; // indikator untuk menandai pemuatan pertama kali, menjadi false setelah data dashboard berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data dashboard, menjadi false setelah proses selesai

  // angular menyuntikkan service transaksi, produk, router, akun, change detector, dan dexie, lalu mengambil username pengguna yang login
  constructor(private transactionservice: TransactionService, private productservice: ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef, private productService: ProductService, private dex: Dexieservice) {
    this.username = this.accountService.getUsername();
  }

  // jalan sekali saat halaman dibuat, arahkan ke halaman login jika pengguna belum login
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
  }

  // jalan setiap kali halaman dashboard akan ditampilkan, cek status login dan koneksi lalu muat data dashboard
  ionViewWillEnter() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
    
    // aktifkan indikator loading sebelum mengecek koneksi
    this.isLoading = true;
    this.cdr.detectChanges();
    
    // cek koneksi ke server terlebih dahulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        // koneksi tersedia, matikan mode offline lalu muat ulang data dashboard
        this.offlineMode = false;
        this.getDashboardData();
        this.cdr.detectChanges();
      },
      (error) => {
        // koneksi gagal, aktifkan mode offline, hentikan loading, dan hitung jumlah produk dari dexie lokal
        this.offlineMode = true;
        this.isLoading = false;
        this.loadNumOfProductsFromDexie();
        this.cdr.detectChanges();
      }
    );
    // mulai pengecekan koneksi secara berkala
    this.startTimer();
  }

  // jalan sebelum halaman ditinggalkan, hentikan timer pemantau koneksi agar tidak terjadi kebocoran memori
  ionViewWillLeave() {
    // hentikan timer pemantau koneksi
    this.timerSubscription?.unsubscribe();
  }

  // memulai timer berkala untuk memantau perubahan status koneksi online dan offline
  startTimer() {
    // hentikan timer sebelumnya jika ada agar tidak menumpuk
    this.timerSubscription?.unsubscribe();

    // jalankan pengecekan koneksi setiap interval offlineModeIntervalCheck
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline dan sekarang online, matikan mode offline lalu muat ulang data dashboard
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getDashboardData();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // jika sebelumnya online dan sekarang offline, aktifkan mode offline dan ambil jumlah produk dari dexie lokal
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.loadNumOfProductsFromDexie();
          }
          this.cdr.detectChanges();
        }
      );
    });
  }
  

  // mengambil ringkasan data penjualan dan produk terlaris dari server
  getDashboardData() {
    // aktifkan indikator loading sebelum memanggil API
    this.isLoading = true;
    this.cdr.detectChanges();

    this.transactionservice.getDashboardSummary().subscribe(
      (data) => {
        // simpan dan petakan seluruh data ringkasan dashboard dari respon server ke properti halaman
        this.dashboardData = data;

        this.todaysRevenue = this.dashboardData.todaysRevenue;
        this.todaysProfit = this.dashboardData.todaysProfit;
        this.todaysTransactionNumber = this.dashboardData.todaysTransactionNumber;
        this.todaysItemsSold = this.dashboardData.todaysItemsSold;
        this.todaysBestSellerProduct = this.dashboardData.todaysBestSellerProduct;
        this.todaysBestSellerQty = this.dashboardData.todaysBestSellerQty;

        this.numOfProducts = this.dashboardData.numOfProducts;

        this.bestSellerProduct = this.dashboardData.bestSellerProduct;
        this.bestSellerQty = this.dashboardData.bestSellerQty;

        this.adaTodaysBestSeller = this.dashboardData.adaTodaysBestSeller;
        this.adaAllTimeBestSeller = this.dashboardData.adaAllTimeBestSeller;
        
        // matikan indikator loading dan tandai pemuatan pertama selesai
        this.isLoading = false;
        this.isFirstLoading = false;
        this.cdr.detectChanges();
      },
      (error) => {
        // jika gagal memuat data dari server, aktifkan mode offline dan hitung jumlah produk dari dexie lokal
        this.offlineMode = true;
        this.isLoading = false;
        this.loadNumOfProductsFromDexie();
        this.cdr.detectChanges();
      }
    );
  }

  // menghitung jumlah produk yang belum terhapus dari database lokal dexie sebagai cadangan saat offline
  loadNumOfProductsFromDexie() {
    this.dex.getAllProducts().then((data) => {
      let count = 0;
      // hitung hanya produk yang status isDeleted-nya false
      for (let i = 0; i < data.length; i++) {
        if (data[i].isDeleted === false) {
          count++;
        }
      }
      // simpan total produk aktif lalu perbarui tampilan
      this.numOfProducts = count;
      this.cdr.detectChanges();
    });
  }
}
