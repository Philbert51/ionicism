import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { TransactionService } from '../transaction-service';
import { Router } from '@angular/router';
import { AccountService } from '../account-service';
import {ProductService} from '../product-service';
import { interval, Subscription } from 'rxjs';
import { LoadingController } from '@ionic/angular'; // LoadingController untuk menampilkan indikator loading saat memuat data produk

// halaman riwayat transaksi, menampilkan transaksi yang sudah selesai sesuai filter periode
@Component({
  selector: 'app-transactionhistory',
  templateUrl: './transactionhistory.page.html',
  styleUrls: ['./transactionhistory.page.scss'],
  standalone: false,
})
export class TransactionhistoryPage implements OnInit {
  arrBulan: string[] = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]; // nama bulan, diakses dengan nomor bulan dari getmonth yang dimulai dari nol
  jenisTampilan: string = "hariini"; // filter periode yang dipilih
  filterBulan: number = 0; // nomor bulan pilihan untuk filter periode, 0 berarti januari
  currentDate = new Date(); // tanggal dan waktu saat halaman dibuat, diganti dengan yang terbaru saat memilih bulan ini
  currentYear: number = this.currentDate.getFullYear(); // tahun dari tanggal sekarang
  filterTahun: number = this.currentYear; // tahun pilihan untuk filter periode, awalnya tahun sekarang dan diubah tombol tahun sebelumnya dan sesudahnya
  adaData: boolean = false; // true kalau ada transaksi untuk ditampilkan, false memunculkan tulisan tidak ada transaksi

  transactions: any[] = []; // daftar transaksi yang tampil di layar, isinya objek transaksi dari service
  totalRevenue: number = 0; // total pendapatan untuk periode yang tampil
  totalProfit: number = 0; // total keuntungan untuk periode yang tampil
  numOfTransactions: number = 0; // jumlah transaksi yang selesai pada periode yang tampil

  offlineMode: boolean = false;
  timerSubscription: Subscription | undefined;
  offlineModeIntervalCheck: number = 5000; // ms

  isFirstLoading: boolean = true; // indikator untuk menampilkan loading pertama kali, dihapus setelah data produk berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data produk, dihapus setelah data produk berhasil dimuat

  constructor(private transactionservice: TransactionService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef, private productService: ProductService, private loadingCtrl: LoadingController) { }

  // ionic menyimpan halaman di cache, jadi fungsi ini hanya jalan sekali dan tidak di setiap kunjungan
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // default tampilkan transaksi hr ini
    this.jenisTampilan = "hariini";
    // this.getTransactions(); // pakai di willEnter aja
  }

  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
    this.timerSubscription?.unsubscribe();
  }

  async getTransactions() {
    this.isLoading = true;
    this.cdr.detectChanges();
    if (this.jenisTampilan == "hariini") {
      this.transactionservice.getTransactionToday().subscribe(
        (data) => {
          this.transactions = data;
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }

          this.totalRevenue = this.countRevenue();
          this.totalProfit = this.countProfit();
          this.numOfTransactions = this.transactions.length;

          this.isLoading = false;

          this.isFirstLoading = false;
          
          this.cdr.markForCheck();
        }
      );
    }
    else if (this.jenisTampilan == "bulanini") {
      // filter bulan ini, tanggal diambil ulang supaya bulan dan tahunnya terbaru
      this.currentDate = new Date();
      // month ditambah 1 karena di sini bulan start dari 0, sementara di API start dari 1
      this.transactionservice.getTransactionFiltered(this.currentDate.getMonth() + 1, this.currentDate.getFullYear()).subscribe(
        (data) => {
          this.transactions = data;
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }
          this.isLoading = false;
          this.totalRevenue = this.countRevenue();
          this.totalProfit = this.countProfit();
          this.numOfTransactions = this.transactions.length;
          this.cdr.markForCheck();
        }
      );
    }
    else if (this.jenisTampilan == "filterperiode") {
      // month ditambah 1 karena di sini bulan start dari 0, sementara di API start dari 1
      this.transactionservice.getTransactionFiltered(this.filterBulan + 1, this.filterTahun).subscribe(
        (data) => {
          this.transactions = data;
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }
          this.isLoading = false;
          this.totalRevenue = this.countRevenue();
          this.totalProfit = this.countProfit();
          this.numOfTransactions = this.transactions.length;
          this.cdr.markForCheck();
        }
      );
    }
  }

  // memuat ulang transaksi hari ini, juga dipanggil oleh tombol refresh
  // refreshData() {

  //   // Default tampilkan transaksi HARI INI
  //   this.transactions = this.transactionservice.getTransactionToday();

  //   // hitung total pendapatan, keuntungan, dan jumlah transaksi untuk hari ini
  //   this.totalRevenue = this.transactionservice.countRevenue(true);
  //   this.totalProfit = this.transactionservice.countProfit(true);
  //   this.numOfTransactions = this.transactionservice.countNumberOfTransactions(true);
  //   const tempCompleted: any[] = []; // menampung transaksi hari ini yang sudah selesai

  //   // saring hanya transaksi yang sudah selesai, keranjang yang belum selesai tidak ditampilkan
  //   for (const t of this.transactions) {
  //     if (t.isCompleted) {
  //       tempCompleted.push(t);
  //     }
  //   }

  //   // ganti daftar yang tampil dengan hasil saringan
  //   this.transactions = tempCompleted;

  //   // tandai ada tidaknya data, dipakai layar untuk memilih antara daftar dan pesan kosong
  //   if (this.transactions.length == 0) {
  //     this.adaData = false;
  //   }
  //   else {
  //     this.adaData = true;
  //   }
  // }

  // jalan setiap kali halaman ditampilkan lagi, jadi data ikut diperbarui saat kembali dari halaman lain
  ionViewWillEnter() {
    this.isLoading = true;
    this.cdr.detectChanges(); // <-- cdr dipasang di sini (di luar subscribe)

    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.getTransactions();
        this.cdr.detectChanges();
      },
      (error) => {
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    this.startTimer();
  }

  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    
    // timer untuk memuat ulang data setiap 5 menit, supaya data tetap up to date kalau ada transaksi baru
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      // cek koneksi dulu
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // Jika sebelumnya offline, sekarang online, maka muat ulang data
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getTransactions();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // Jika sebelumnya online, sekarang offline, maka ubah status offline
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  // mundur satu tahun lalu hitung ulang data
  yearBefore() {
    this.filterTahun--;
    this.getTransactions();
  }

  // maju satu tahun lalu hitung ulang data
  yearAfter() {
    this.filterTahun++;
    this.getTransactions();
  }

  // mengisi daftar transaksi dan semua total sesuai filter periode yang dipilih
  changePeriodFilter() {
    this.getTransactions();
  }

  // mengubah tanggal menjadi teks, contohnya 5 oktober 2026, 09:05
  formatDate(tanggal: string): string {
    // format yg dikembalikan API: 2026-12-15 07:44:40
    const tanggalSaja = tanggal.split(' ')[0];
    const arrTanggalSaja = tanggalSaja.split('-');
    const hari = arrTanggalSaja[2];
    const bulan = parseInt(arrTanggalSaja[1]);
    const tahun = arrTanggalSaja[0]
    const jamSaja = tanggal.split(' ')[1];

    // susun semua bagian menjadi satu teks, nama bulan diambil dari arrbulan memakai nomor bulan
    return hari + " " + this.arrBulan[bulan - 1] + " " + tahun + ", " + jamSaja;
  }

  countRevenue() {
    let total = 0;
    for (let i in this.transactions) {
      total += this.transactions[i].total_transaksi;
    }
    return total;
  }

  countProfit() {
    let total = 0;
    for (let i in this.transactions) {
      total += this.transactions[i].total_profit;
    }
    return total;
  }

  // menjumlahkan quantity semua item di satu transaksi
  countItemsQtyTotal(transaction: any): number {
    let total = 0; // jumlah semua quantity, mulai dari nol

    // for in memberi nomor indeks, bukan isinya, jadi item diambil dengan produk[i]
    for (let i in transaction.items) {
      total += transaction.items[i].quantity;
    }
    return total;
  }

  // pindah ke halaman order untuk membuat transaksi baru
  addTransaction() {
    this.router.navigate(['/order']);
  }
}
