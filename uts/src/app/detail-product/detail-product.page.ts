import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../product-service';

// halaman detail produk versi lama (saat ini tidak digunakan; halaman detail aktif ada di product/detail)
// peringatan: tidak ada rute di aplikasi yang memuat modul halaman ini, dan modul routing-nya belum mendaftarkan parameter :id
@Component({
  selector: 'app-detail-product',
  templateUrl: './detail-product.page.html',
  styleUrls: ['./detail-product.page.scss'],
  standalone: false,
})
export class DetailProductPage implements OnInit {

  // angular menyuntikkan route aktif dan service produk yang dipakai bersama
  constructor(private route: ActivatedRoute, private productService: ProductService) { }

  id = 0; // indeks posisi produk di array (bukan id produk dari database), diisi dari parameter rute
  product:any[]=[]; // seluruh daftar produk dari service, template memilih satu elemen dengan product[id]

  // jalan saat halaman dibuat, mengambil parameter id dari url dan referensi seluruh daftar produk dari service
  // peringatan: template mengakses product[id] sebagai indeks array berbasis nol, bukan mencari berdasarkan properti id produk
  ngOnInit() {
    // params langsung memberi nilai saat disubscribe, jadi id sudah terisi di baris berikutnya
    this.route.params.subscribe(params =>{
      // nilai dari url berupa string walaupun id dideklarasikan sebagai number
      this.id = params['id'];
    });

    // isinya adalah referensi ke array milik service, bukan salinan
    this.product = this.productService.product;
  }

}
