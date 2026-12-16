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

  // angular memberikan route, service, router, dan account service yang dipakai bersama
  constructor(private route: ActivatedRoute, private productService:ProductService, private router: Router, private accountService: AccountService, private cdr: ChangeDetectorRef) { }

  productId: number = 0; // id produk yang dibuka, diisi dari parameter rute
  product:any; // objek produk yang dibuka, diisi di ngoninit dan null kalau tidak ditemukan

  // jalan saat halaman dibuat, memeriksa login lalu memuat produk berdasarkan id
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

    //cek apakah list produk sudah ada di service, kalau belum ambil dari server
    if (this.productService.product.length === 0) {
      this.productService.getAllProduct().subscribe(
        (response) => {
          this.productService.product = response as any[];
          this.product = this.productService.getProductById(this.productId);
          this.cdr.detectChanges();
        },
        (error) => {
          console.error(error.error.message);
        }
      );
    } else {
      this.product = this.productService.getProductById(this.productId);
    }

    //cek kategori, kalau belum ambil dari server
    if (this.productService.kategori.length === 0) {
      this.productService.getAllCategory().subscribe(
        (response) => {
          this.productService.kategori = response as any[];
          this.cdr.detectChanges();
        },
        (error) => {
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
