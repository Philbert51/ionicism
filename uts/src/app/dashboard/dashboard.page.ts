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
  dashboardData: any;

  arrTodaysTransactions: any[] = []; // transaksi hari ini dari service

  todaysRevenue: number = 0; // total pendapatan hari ini
  todaysProfit: number = 0; // total keuntungan hari ini
  todaysTransactionNumber: number = 0; // jumlah transaksi hari ini
  todaysItemsSold: number = 0; // jumlah transaksi hari ini
  todaysBestSellerProduct: any; // objek produk terlaris hari ini, kosong sampai ada data
  todaysBestSellerQty: number = 0; // jumlah terjual dari produk terlaris hari ini
  numOfProducts: number = 0; // jumlah produk yang belum terhapus
  bestSellerProduct: any; // objek produk terlaris sepanjang waktu, kosong sampai ada data
  bestSellerQty: number = 0; // jumlah terjual dari produk terlaris sepanjang waktu

  adaTodaysBestSeller: boolean = false; // true kalau ada produk terlaris hari ini
  adaAllTimeBestSeller: boolean = false; // true kalau ada produk terlaris sepanjang waktu

  username: string = ''; // nama pengguna yang login, diisi di constructor dari account service
 
  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined;
  offlineModeIntervalCheck: number = 5000; // ms

  isFirstLoading: boolean = true; // indikator untuk menampilkan loading pertama kali, dihapus setelah data produk berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data produk, dihapus setelah data produk berhasil dimuat

  constructor(private transactionservice: TransactionService, private productservice: ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef, private productService: ProductService, private dex: Dexieservice) {
    this.username = this.accountService.getUsername();
  }

  // jalan sekali saat halaman dibuat karena ionic menyimpan halaman di cache, tombol refresh memanggil fungsi ini lagi untuk memuat ulang data
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
  }

  ionViewWillEnter() {
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
    
    this.isLoading = true;
    this.cdr.detectChanges();
    
    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        // Refresh kembali data tiap buka hlm dashboard
        this.getDashboardData();
        this.cdr.detectChanges();
      },
      (error) => {
        this.offlineMode = true;
        this.isLoading = false;
        this.loadNumOfProductsFromDexie();
        this.cdr.detectChanges();
      }
    );
    this.startTimer();
  }

  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
    this.timerSubscription?.unsubscribe();
  }

  startTimer() {
    this.timerSubscription?.unsubscribe();

    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // Jika sebelumnya offline, dan sekarang online, refresh data dashboard
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getDashboardData();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // Jika sebelumnya online, dan sekarang offline, set offlineMode ke true
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.loadNumOfProductsFromDexie();
          }
          this.cdr.detectChanges();
        }
      );
    });
  }
  

  getDashboardData() {
    this.isLoading = true;
    this.cdr.detectChanges();

    this.transactionservice.getDashboardSummary().subscribe(
      (data) => {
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
        
        this.isLoading = false;
        this.isFirstLoading = false;
        this.cdr.detectChanges();
      },
      (error) => {
        this.offlineMode = true;
        this.isLoading = false;
        this.loadNumOfProductsFromDexie();
        this.cdr.detectChanges();
      }
    );
  }

  loadNumOfProductsFromDexie() {
    this.dex.getAllProducts().then((data) => {
      let count = 0;
      for (let i = 0; i < data.length; i++) {
        if (data[i].isDeleted === false) {
          count++;
        }
      }
      this.numOfProducts = count;
      this.cdr.detectChanges();
    });
  }
}
