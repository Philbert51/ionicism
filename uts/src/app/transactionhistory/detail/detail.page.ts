import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TransactionService } from '../../transaction-service';
import { ProductService } from '../../product-service';
import { Router } from '@angular/router';
import { AccountService } from '../../account-service';

// halaman detail satu transaksi, id transaksi diambil dari parameter rute
@Component({
  selector: 'app-detail',
  templateUrl: './detail.page.html',
  styleUrls: ['./detail.page.scss'],
  standalone: false,
})
export class DetailPage implements OnInit {
  transaction: any[] = []; // objek transaksi yang dibuka
  adaData: boolean = false; // true kalau transaksi ditemukan, false memunculkan tulisan data tidak ditemukan

  // angular memberikan route, service, dan router yang dipakai bersama
  constructor(private route: ActivatedRoute, private transactionservice: TransactionService, private productservice: ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef) { }

  id = 0; // id transaksi yang dibuka, diisi dari parameter rute

  // jalan saat halaman dibuat, memuat transaksi beserta detail produknya
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // params langsung memberi nilai saat disubscribe, jadi id sudah terisi di baris berikutnya
    this.route.params.subscribe(params => {
      // nilai dari url berupa string walaupun id dideklarasikan sebagai number
      this.id = params['id'];
      this.getTransaction();
    });
  }

  getTransaction() {
    // Ambil transaksi berdasarkan id
    this.transactionservice.getTransactionByIdAPI(this.id).subscribe(
      (data) => {
        this.transaction = data;
        console.log('Struktur 1 transaksi:', this.transaction[0]);
        if (this.transaction.length > 0) {
          this.adaData = true;
        }
        else {
          this.adaData = false;
        }
        this.cdr.markForCheck();
      }
    );
  }

  // mengubah tanggal menjadi teks, contohnya 5 oktober 2026, 09:05
  formatDate(tanggal: string): string {
    const arrBulan: string[] = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"]; // nama bulan, diakses dengan nomor bulan dari getmonth yang dimulai dari nol
    // format yg dikembalikan API: 2026-12-15 07:44:40
    const tanggalSaja = tanggal.split(' ')[0];
    const arrTanggalSaja = tanggalSaja.split('-');
    const hari = arrTanggalSaja[2];
    const bulan = parseInt(arrTanggalSaja[1]);
    const tahun = arrTanggalSaja[0]
    const jamSaja = tanggal.split(' ')[1];

    // susun semua bagian menjadi satu teks, nama bulan diambil dari arrbulan memakai nomor bulan
    return hari + " " + arrBulan[bulan - 1] + " " + tahun + ", " + jamSaja;
  }

  // menjumlahkan quantity semua item di transaksi ini
  countItemsQtyTotal(): number {
    let total = 0; // jumlah semua quantity, mulai dari nol

    // for in memberi nomor indeks, bukan isinya, jadi item diambil dengan produk[i]
    for (let i in this.transaction[0].items) {
      total += this.transaction[0].items[i].quantity;
    }
    return total;
  }
}
