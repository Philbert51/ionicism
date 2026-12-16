import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../product-service';
import { Router } from '@angular/router';
import { AccountService } from '../../account-service';
import { ChangeDetectorRef } from '@angular/core';

// halaman detail satu produk, id produk diambil dari parameter rute
@Component({
  selector: 'app-detail',
  templateUrl: './detail.page.html',
  styleUrls: ['./detail.page.scss'],
  standalone: false,
})
export class DetailPage implements OnInit {

  // angular menyuntikkan route aktif, service produk, router, account service, dan change detector
  constructor(private route: ActivatedRoute, private productService:ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef) { }

  productId: number = 0; // id produk yang dibuka, diisi dari parameter rute
  product:any; // objek produk yang dibuka, diisi dari cache service atau hasil fetch fallback dari server (null kalau tidak ditemukan)

  // jalan saat halaman dibuat: memeriksa login, membaca id dari rute, lalu memuat produk dan kategori (dengan fetch fallback ke server jika cache service masih kosong)
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // params langsung memberi nilai saat disubscribe, jadi productid sudah terisi di baris berikutnya
    this.route.params.subscribe(params => {
      // nilai dari url berupa string walaupun productid dideklarasikan sebagai number
      this.productId = params['id'];
    });

    // fallback fetch produk: jika array produk di service masih kosong (misal halaman dibuka langsung lewat URL atau di-refresh), ambil dari server terlebih dahulu
    if (this.productService.product.length === 0) {
      this.productService.getAllProduct().subscribe(
        (response) => {
          // simpan daftar produk ke service, cari produk sesuai productId, lalu paksa pembaruan tampilan
          this.productService.product = response as any[];
          this.product = this.productService.getProductById(this.productId);
          this.cdr.detectChanges();
        },
        (error) => {
          // catat pesan error di konsol jika gagal mengambil daftar produk dari server
          console.error(error.error.message);
        }
      );
    } else {
      // data produk sudah tersedia di cache service, langsung cari produk berdasarkan productId tanpa memanggil server
      this.product = this.productService.getProductById(this.productId);
    }

    // fallback fetch kategori: jika array kategori di service masih kosong, ambil dari server agar nama kategori produk bisa ditampilkan
    if (this.productService.kategori.length === 0) {
      this.productService.getAllCategory().subscribe(
        (response) => {
          // simpan daftar kategori ke service lalu paksa pembaruan tampilan agar getProductCategoryName menampilkan nama kategori
          this.productService.kategori = response as any[];
          this.cdr.detectChanges();
        },
        (error) => {
          // catat pesan error di konsol jika gagal mengambil daftar kategori dari server
          console.error(error.error.message);
        }
      );
    }
  }

  // mengubah id kategori menjadi nama kategori untuk ditampilkan
  getProductCategoryName(kategoriId: number): string {
    return this.productService.getCategoryNameById(kategoriId);
  }
}
