import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TransactionService } from '../../transaction-service';
import { ProductService } from '../../product-service';
import { Router } from '@angular/router';
import { AccountService } from '../../account-service';

// halaman detail satu transaksi, mengambil data transaksi dari API berdasarkan id pada parameter rute
@Component({
  selector: 'app-detail',
  templateUrl: './detail.page.html',
  styleUrls: ['./detail.page.scss'],
  standalone: false,
})
export class DetailPage implements OnInit {
  transaction: any[] = []; // array respons API berisi detail transaksi yang dibuka (data transaksi utama berada di indeks 0)
  adaData: boolean = false; // true kalau transaksi ditemukan, false memunculkan tulisan data tidak ditemukan

  // menyuntikkan ActivatedRoute (baca parameter id), TransactionService, ProductService, Router, AccountService (cek login), dan ChangeDetectorRef
  constructor(private route: ActivatedRoute, private transactionservice: TransactionService, private productservice: ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef) { }

  id = 0; // id transaksi yang dibuka, diisi dari parameter rute (:id)

  // dijalankan saat halaman dibuat: memeriksa status login lalu membaca parameter id dari rute untuk memuat detail transaksi dari API
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // dengarkan parameter rute (:id), lalu ambil detail transaksi dari server berdasarkan id tersebut
    this.route.params.subscribe(params => {
      // nilai dari url berupa string walaupun id dideklarasikan sebagai number
      this.id = params['id'];
      this.getTransaction();
    });
  }

  // mengambil detail satu transaksi beserta daftar itemnya dari server melalui API getTransactionByIdAPI
  getTransaction() {
    // panggil API detail transaksi berdasarkan this.id
    this.transactionservice.getTransactionByIdAPI(this.id).subscribe(
      (data) => {
        // simpan array hasil API ke properti transaction (objek transaksi utama berada di indeks 0)
        this.transaction = data;
        console.log('Struktur 1 transaksi:', this.transaction[0]); // log struktur transaksi untuk kebutuhan debug
        // tandai ada tidaknya data agar template memilih antara detail transaksi atau pesan data tidak ditemukan
        if (this.transaction.length > 0) {
          this.adaData = true;
        }
        else {
          this.adaData = false;
        }
        // tandai komponen agar Angular memeriksa ulang perubahan tampilan
        this.cdr.markForCheck();
      }
    );
  }

  // mengubah string tanggal dari API ("YYYY-MM-DD HH:mm:ss") menjadi teks berbahasa Indonesia, contoh: "15 Desember 2026, 07:44:40"
  formatDate(tanggal: string): string {
    const arrBulan: string[] = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]; // daftar nama bulan bahasa Indonesia (indeks 0 = Januari sampai 11 = Desember)
    // pisahkan bagian tanggal dan jam dari format string API (contoh: "2026-12-15 07:44:40")
    const tanggalSaja = tanggal.split(' ')[0];
    const arrTanggalSaja = tanggalSaja.split('-'); // pecah tanggal menjadi [tahun, bulan, hari]
    const hari = arrTanggalSaja[2];
    const bulan = parseInt(arrTanggalSaja[1]); // ubah string nomor bulan (1-12) menjadi integer
    const tahun = arrTanggalSaja[0]
    const jamSaja = tanggal.split(' ')[1];

    // susun semua bagian menjadi satu teks; nomor bulan dikurangi 1 agar sesuai dengan indeks arrBulan
    return hari + " " + arrBulan[bulan - 1] + " " + tahun + ", " + jamSaja;
  }

  // menjumlahkan quantity seluruh item pada transaksi yang sedang dibuka (this.transaction[0].items)
  countItemsQtyTotal(): number {
    let total = 0; // jumlah semua quantity, mulai dari nol

    // for..in memberi nomor indeks, bukan isinya, jadi item diambil lewat this.transaction[0].items[i]
    for (let i in this.transaction[0].items) {
      total += this.transaction[0].items[i].quantity;
    }
    return total;
  }
}
