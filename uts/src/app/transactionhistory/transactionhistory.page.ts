import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { TransactionService } from '../transaction-service';
import { Router } from '@angular/router';
import { AccountService } from '../account-service';
import {ProductService} from '../product-service';
import { interval, Subscription } from 'rxjs';
import { LoadingController } from '@ionic/angular'; // LoadingController untuk menampilkan indikator loading saat memuat data riwayat transaksi

// halaman riwayat transaksi, mengambil dan menampilkan daftar transaksi dari server sesuai filter periode
@Component({
  selector: 'app-transactionhistory',
  templateUrl: './transactionhistory.page.html',
  styleUrls: ['./transactionhistory.page.scss'],
  standalone: false,
})
export class TransactionhistoryPage implements OnInit {
  arrBulan: string[] = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]; // nama bulan, diakses menggunakan indeks 0-11 (Januari-Desember)
  jenisTampilan: string = "hariini"; // filter periode yang dipilih ("hariini", "bulanini", atau "filterperiode")
  filterBulan: number = 0; // indeks bulan pilihan untuk filter periode (0 berarti Januari, ditambah 1 saat dikirim ke API)
  currentDate = new Date(); // tanggal dan waktu saat halaman dibuat, diganti dengan yang terbaru saat memilih bulan ini
  currentYear: number = this.currentDate.getFullYear(); // tahun dari tanggal sekarang
  filterTahun: number = this.currentYear; // tahun pilihan untuk filter periode, awalnya tahun sekarang dan diubah tombol tahun sebelumnya dan sesudahnya
  adaData: boolean = false; // true kalau ada transaksi untuk ditampilkan, false memunculkan tulisan tidak ada transaksi

  transactions: any[] = []; // daftar transaksi yang tampil di layar, diisi dari respons API TransactionService
  totalRevenue: number = 0; // total pendapatan untuk periode yang tampil
  totalProfit: number = 0; // total keuntungan untuk periode yang tampil
  numOfTransactions: number = 0; // jumlah transaksi pada periode yang tampil

  offlineMode: boolean = false; // penanda status offline; true menyembunyikan konten riwayat transaksi dan menampilkan pesan offline
  timerSubscription: Subscription | undefined; // menyimpan subscription interval pengecekan koneksi agar bisa dihentikan saat keluar halaman
  offlineModeIntervalCheck: number = 5000; // interval pengecekan koneksi ke server dalam milidetik (5 detik)

  isFirstLoading: boolean = true; // penanda pemuatan awal halaman riwayat transaksi, diubah menjadi false setelah data hari ini pertama kali selesai dimuat
  isLoading: boolean = false; // indikator untuk menampilkan spinner loading saat mengambil data riwayat transaksi dari server

  // menyuntikkan service transaksi, router, status login akun, ChangeDetectorRef, ProductService (untuk cek koneksi), dan LoadingController
  constructor(private transactionservice: TransactionService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef, private productService: ProductService, private loadingCtrl: LoadingController) { }

  // dijalankan sekali saat halaman pertama kali dibuat (ionic menyimpan halaman di cache); pemuatan data dilakukan di ionViewWillEnter
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // default tampilkan transaksi hari ini
    this.jenisTampilan = "hariini";
    // this.getTransactions(); // pakai di willEnter aja
  }

  // dipanggil saat pengguna meninggalkan halaman, menghentikan timer pengecekan koneksi agar tidak terjadi memory leak
  ionViewWillLeave() {
    this.timerSubscription?.unsubscribe();
  }

  // mengambil data riwayat transaksi dari server sesuai filter periode yang aktif, lalu menghitung ringkasan pendapatan, keuntungan, dan jumlah transaksi
  async getTransactions() {
    // tampilkan indikator loading sebelum memanggil API
    this.isLoading = true;
    this.cdr.detectChanges();
    if (this.jenisTampilan == "hariini") {
      // ambil daftar transaksi khusus hari ini dari API
      this.transactionservice.getTransactionToday().subscribe(
        (data) => {
          this.transactions = data;
          // tandai ada tidaknya data untuk menentukan tampilan daftar atau pesan kosong
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }

          // hitung ulang total pendapatan, keuntungan, dan jumlah transaksi
          this.totalRevenue = this.countRevenue();
          this.totalProfit = this.countProfit();
          this.numOfTransactions = this.transactions.length;

          // matikan indikator loading dan tandai pemuatan awal sudah selesai
          this.isLoading = false;

          this.isFirstLoading = false;
          
          this.cdr.markForCheck();
        }
      );
    }
    else if (this.jenisTampilan == "bulanini") {
      // filter bulan ini, tanggal diambil ulang supaya bulan dan tahunnya terbaru
      this.currentDate = new Date();
      // bulan ditambah 1 karena getMonth() mulai dari 0, sedangkan API memakai 1-12
      this.transactionservice.getTransactionFiltered(this.currentDate.getMonth() + 1, this.currentDate.getFullYear()).subscribe(
        (data) => {
          this.transactions = data;
          // tandai ada tidaknya data pada bulan ini
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }
          // matikan indikator loading lalu hitung ulang ringkasan transaksi
          this.isLoading = false;
          this.totalRevenue = this.countRevenue();
          this.totalProfit = this.countProfit();
          this.numOfTransactions = this.transactions.length;
          this.cdr.markForCheck();
        }
      );
    }
    else if (this.jenisTampilan == "filterperiode") {
      // bulan ditambah 1 karena filterBulan mulai dari 0, sedangkan API memakai 1-12
      this.transactionservice.getTransactionFiltered(this.filterBulan + 1, this.filterTahun).subscribe(
        (data) => {
          this.transactions = data;
          // tandai ada tidaknya data pada bulan dan tahun yang dipilih
          if (this.transactions.length > 0) {
            this.adaData = true;
          }
          else {
            this.adaData = false;
          }
          // matikan indikator loading lalu hitung ulang ringkasan transaksi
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

  // dijalankan setiap kali halaman akan tampil: memastikan pengguna sudah login, mengecek koneksi, memuat transaksi dari server, dan menyalakan timer koneksi
  ionViewWillEnter() {
    this.isLoading = true;
    this.cdr.detectChanges(); // perbarui tampilan segera agar indikator loading langsung muncul

    // jika pengguna belum login, arahkan ke halaman login dan hentikan eksekusi
    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi ke server terlebih dahulu sebelum memuat data riwayat transaksi
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.getTransactions();
        this.cdr.detectChanges();
      },
      (error) => {
        // jika gagal terhubung, aktifkan tampilan mode offline
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    // mulai pengecekan koneksi berkala selama halaman terbuka
    this.startTimer();
  }

  // memulai timer pengecekan koneksi berkala setiap 5 detik (offlineModeIntervalCheck) untuk memantau status online/offline
  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    
    // jalankan cek koneksi setiap 5 detik (5000 ms); jika pulih dari offline ke online, muat ulang data riwayat transaksi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      // cek koneksi ke server
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline lalu kembali online, matikan mode offline dan muat ulang data riwayat transaksi
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getTransactions();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // jika sebelumnya online lalu terputus, aktifkan mode offline dan perbarui tampilan
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  // mundur satu tahun lalu muat ulang riwayat transaksi untuk periode baru
  yearBefore() {
    this.filterTahun--;
    this.getTransactions();
  }

  // maju satu tahun lalu muat ulang riwayat transaksi untuk periode baru
  yearAfter() {
    this.filterTahun++;
    this.getTransactions();
  }

  // memuat ulang daftar transaksi dan ringkasan sesuai filter periode yang baru dipilih
  changePeriodFilter() {
    this.getTransactions();
  }

  // mengubah string tanggal dari API ("YYYY-MM-DD HH:mm:ss") menjadi teks berbahasa Indonesia, contoh: "15 Desember 2026, 07:44:40"
  formatDate(tanggal: string): string {
    // pisahkan bagian tanggal dan jam dari format string API (contoh: "2026-12-15 07:44:40")
    const tanggalSaja = tanggal.split(' ')[0];
    const arrTanggalSaja = tanggalSaja.split('-'); // pecah tanggal menjadi [tahun, bulan, hari]
    const hari = arrTanggalSaja[2];
    const bulan = parseInt(arrTanggalSaja[1]); // ubah nomor bulan (1-12) menjadi integer
    const tahun = arrTanggalSaja[0]
    const jamSaja = tanggal.split(' ')[1];

    // susun semua bagian menjadi satu teks; nomor bulan dikurangi 1 agar sesuai dengan indeks arrBulan
    return hari + " " + this.arrBulan[bulan - 1] + " " + tahun + ", " + jamSaja;
  }

  // menjumlahkan total_transaksi dari seluruh transaksi yang sedang ditampilkan untuk mendapatkan total pendapatan
  countRevenue() {
    let total = 0;
    for (let i in this.transactions) {
      total += this.transactions[i].total_transaksi;
    }
    return total;
  }

  // menjumlahkan total_profit dari seluruh transaksi yang sedang ditampilkan untuk mendapatkan total keuntungan
  countProfit() {
    let total = 0;
    for (let i in this.transactions) {
      total += this.transactions[i].total_profit;
    }
    return total;
  }

  // menjumlahkan quantity seluruh item di dalam satu objek transaksi
  countItemsQtyTotal(transaction: any): number {
    let total = 0; // jumlah semua quantity, mulai dari nol

    // for..in memberi nomor indeks, bukan isinya, jadi item diambil lewat transaction.items[i]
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
