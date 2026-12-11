import { Component, OnInit } from '@angular/core';
import { TransactionService } from '../transaction-service';
import { ProductService } from '../product-service';
import { Router } from '@angular/router';
import { ChangeDetectorRef } from '@angular/core';
import { AccountService } from '../account-service';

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


  constructor(private transactionservice: TransactionService, private productservice: ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef) {
    this.username = this.accountService.getUsername();
  }

  // jalan sekali saat halaman dibuat karena ionic menyimpan halaman di cache, tombol refresh memanggil fungsi ini lagi untuk memuat ulang data
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }
    this.getDashboardData();
  }

  ionViewWillEnter() {
    // Refresh kembali data tiap buka hlm dashboard
    this.getDashboardData();
  }

  getDashboardData() {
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

        this.cdr.detectChanges();
      }
    );
  }
}
