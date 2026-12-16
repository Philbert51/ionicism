import { Component, OnInit } from '@angular/core';
import { ProductService } from '../product-service';
import { Router } from '@angular/router';
import { AccountService } from '../account-service';
import { AnimationController } from '@ionic/angular';
import { ChangeDetectorRef } from '@angular/core';
import { Dexieservice } from '../dexieservice';
import { interval, Subscription } from 'rxjs';

import { LoadingController } from '@ionic/angular'; // LoadingController untuk menampilkan indikator loading saat memuat data produk

// halaman daftar produk dengan pencarian dan tombol hapus
@Component({
  selector: 'app-product',
  templateUrl: './product.page.html',
  styleUrls: ['./product.page.scss'],
  standalone: false,
})
export class ProductPage implements OnInit {
  offlineModeIntervalCheck: number = 5000; // ms

  products: any[] = []; // daftar produk yang tampil, diganti hasil pencarian saat sedang mencari
  originalProductList: any[] = []; // daftar lengkap disimpan terpisah supaya semua produk bisa dikembalikan saat pencarian dikosongkan
  searchQuery: string = ''; // teks di kotak pencarian, terhubung dua arah ke input
  productsLength: number = 0; // jumlah produk yang belum terhapus untuk tulisan jumlah produk, dihitung di ngoninit dan dikurangi saat menghapus

  offlineMode: boolean = false;
  timerSubscription: Subscription | undefined;

  // angular memberikan service, router, dan animctrl yang dipakai bersama, 
  constructor(
    private productService: ProductService,
    private router: Router,
    private accountService: AccountService,
    private animCtrl: AnimationController,
    private cdr: ChangeDetectorRef,
    private dex: Dexieservice,
    private loadingCtrl: LoadingController, // LoadingController untuk menampilkan indikator loading saat memuat data produk
  ) { }

  isFirstLoading: boolean = true; // indikator untuk menampilkan loading pertama kali, dihapus setelah data produk berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data produk, dihapus setelah data produk berhasil dimuat

  async showLoading() {
    const loading = await this.loadingCtrl.create({
      message: 'Memuat...',
    });

    await loading.present();
  }

  // ionic menyimpan halaman di cache, jadi fungsi ini hanya jalan sekali dan tidak di setiap kunjungan
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }
  }

  ionViewWillEnter() {
    // kalau belum login, arahkan ke halaman login
    if (this.accountService.isLogin == false) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.productService.getAllCategory().subscribe(
          (response) => {
            // console.log(response);
            this.productService.kategori = response as any[];
            this.loadProducts();
          },
          (error) => {
            console.error(error.error.message);
          },
        );
      },
      (error) => {
        // console.error(error);
        this.offlineMode = true;
        this.dex.getAllProducts().then((data) => {
          this.productService.product = data;
          this.originalProductList = this.productService.product;
          this.products = this.productService.product;
          this.productsLength = this.getNotDeletedProductCount();
          this.cdr.detectChanges();
        });
      },
    );
    this.startTimer();
  }


  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
    this.timerSubscription?.unsubscribe();
  }

  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      // console.clear();
      // cek koneksinya dulu
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // cek apakah status sebelumnya online atau offline. Kalau sebelumnya online, tidak perlu dijalankan
          // Jika sebelumnya offline, maka kita harus memuat ulang data produk dari server
          if (this.offlineMode) {
            this.offlineMode = false;
            if (this.productService.kategori.length === 0) {
              this.productService.getAllCategory().subscribe(
                (response) => {
                  this.productService.kategori = response as any[];
                  this.loadProducts();
                  this.cdr.detectChanges();
                },
                (error) => {
                  console.error(error.error.message);
                }
              );
            } else {
              this.loadProducts();
            }
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // console.error(error);
          // cek apakah status sebelumnya online atau offline. Kalau sebelumnya offline, tidak perlu dijalankan
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.dex.getAllProducts().then((data) => {
              this.productService.product = data;
              this.originalProductList = this.productService.product;
              this.products = this.productService.product;
              this.productsLength = this.getNotDeletedProductCount();
              this.cdr.detectChanges();
            });
          }
        }
      );
    });
  }


  async loadProducts() {
    this.isLoading = true;
    this.cdr.detectChanges(); // <-- cdr dipasang di sini (di luar subscribe)

    if (this.isFirstLoading) {
      await this.showLoading();
    }

    this.productService.getAllProduct().subscribe(
      (response) => {
        this.productService.product = response as any[];
        this.originalProductList = this.productService.product;
        this.products = this.productService.product; // <-- langsung isi variabel untuk *ngFor
        this.productsLength = this.getNotDeletedProductCount();

        this.isLoading = false;

        if (this.isFirstLoading) {
          this.loadingCtrl.dismiss();
        }
        
        this.isFirstLoading = false;

        this.cdr.detectChanges(); // <-- cdr dipasang di sini (di dalam subscribe)
        this.saveToDB(this.originalProductList);
      },
      (error) => {
        this.isLoading = false;
        // console.error(error.error?.message || error);
        if (this.isFirstLoading) {
          this.loadingCtrl.dismiss();
        }
        this.cdr.detectChanges(); // <-- cdr dipasang di sini (di dalam subscribe)
      },
    );
  }

  // dipanggil setiap tombol dilepas di kotak pencarian, daftar produk langsung disaring
  searchProduct() {
    // kotak pencarian kosong atau hanya spasi, jadi tampilkan semua produk lagi
    if (!this.searchQuery || this.searchQuery.trim() == '') {
      this.products = this.originalProductList;
    } else {
      // ada teks pencarian, jadi tampilkan hanya produk yang namanya cocok
      this.products = this.productService.searchProduct(this.searchQuery);
    }
    this.productsLength = this.getNotDeletedProductCount();
    this.cdr.markForCheck();
  }

  getNotDeletedProductCount(): number {
    let count = 0; // jumlah produk yang masih aktif, mulai dari nol
    for (let i = 0; i < this.products.length; i++) {
      // hanya produk yang belum terhapus yang dihitung
      if (this.products[i].isDeleted === false) {
        count++;
      }
    }
    return count;
  }

  // menghapus produk setelah pengguna setuju
  deleteProduct(id: number) {
    const deletedCard = document.querySelector('#product' + id) as HTMLElement;
    const animation = this.animCtrl
      .create()
      .addElement(deletedCard)
      .duration(400)
      .fromTo('transform', 'translateX(0%)', 'translateX(80%)')
      .easing('ease-out')
      .fromTo('opacity', 1, -1)
      .easing('ease-in');

    // kotak konfirmasi, isi blok hanya jalan kalau pengguna memilih ok
    // isinya: jumlah dikurangi, produk ditandai terhapus di service, lalu daftar yang tampil diambil ulang dari service
    // tanda tanya sebelum name mencegah error kalau produk tidak ditemukan
    if (
      confirm(
        'Apakah Anda Yakin Ingin Menghapus ' +
        this.productService.getProductById(id)?.name +
        '?',
      )
    ) {
      // kurangi jumlah yang tampil karena produk akan ditandai terhapus
      this.productsLength--;
      animation.play().then(() => {
        this.productService.deleteProduct(id).subscribe(
          (response) => {
            // console.log(response);
            alert('Data Berhasil Dihapus!');
            this.loadProducts();
            deletedCard.remove();
          },
          (error) => {
            // console.error(error.error.message);
          },
        );
      });
    }
  }

  saveToDB(products: any[]){
    this.dex.saveProduct(products).then(()=>
    {
      console.log("data masuk")
    }).catch(error => {console.log("error: "+error)})
  }
  
}
