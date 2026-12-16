import { Component, OnInit } from '@angular/core';
import { ProductService } from '../../product-service';
import { ActivatedRoute, Router } from '@angular/router';
import { AccountService } from '../../account-service';
import { ChangeDetectorRef } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
// halaman untuk mengubah data produk yang sudah ada
@Component({
  selector: 'app-edit',
  templateUrl: './edit.page.html',
  styleUrls: ['./edit.page.scss'],
  standalone: false,
})
export class EditPage implements OnInit {
  // angular memberikan service, route, router, dan account service yang dipakai bersama
  constructor(
    private productService: ProductService,
    private route: ActivatedRoute,
    private router: Router,
    private accountService: AccountService,
    private cdr: ChangeDetectorRef
  ) { }

  editId: number = 0; // id produk yang sedang diedit, diisi dari parameter rute

  namaProduk: string = ''; // nama produk, terhubung dua arah ke input dan diisi dari produk yang diedit
  hargaBeli: number = 0; // harga beli produk
  hargaJual: number = 0; // harga jual produk
  stock: number = 0; // stok produk

  imageUrl: string = ''; // alamat gambar produk eksternal, boleh dikosongkan
  imageType: string = 'external'; // tipe gambar, bisa "external" atau "local"
  currentLocalPhotoUrl: string = ''; // URL foto produk lokal yang sudah tersimpan di server
  base64: string = ''; // base64 string khusus untuk foto BARU yang diambil dari kamera

  deskripsi: string = ''; // deskripsi produk

  selectedKategori: number = -1; // id kategori yang dipilih, minus satu berarti belum dipilih

  kategoriList: any[] = []; // daftar kategori dari service, setiap entri berisi id dan nama kategori

  isFirstNamaProduk: boolean = true; // true selama kolom nama belum pernah ditinggalkan, supaya pesan error tidak muncul sebelum pengguna mengisi
  isFirstDeskripsi: boolean = true; // true selama kolom deskripsi belum pernah ditinggalkan
  isFirstKategori: boolean = true; // true sampai pilihan kategori pernah ditutup
  isFirstHargaBeli: boolean = true; // true sampai kolom harga beli pernah ditinggalkan
  isFirstHargaJual: boolean = true; // true sampai kolom harga jual pernah ditinggalkan
  isFirstStock: boolean = true; // true sampai kolom stok pernah ditinggalkan
  isLoading: boolean = false; // true saat menunggu respon dari server, menampilkan spinner di tombol simpan
  firstLoading: boolean = true; // true saat halaman pertama kali dimuat, menampilkan spinner di tombol simpan

  // dipanggil saat kolom nama kehilangan fokus, sejak itu pesan error boleh tampil
  setIsFirstNamaProduk() {
    this.isFirstNamaProduk = false;
  }

  // dipanggil saat kolom deskripsi kehilangan fokus, sejak itu pesan error boleh tampil
  setIsFirstDeskripsi() {
    this.isFirstDeskripsi = false;
  }

  // dipanggil saat pilihan kategori ditutup, sejak itu pesan error boleh tampil
  setIsFirstKategori() {
    this.isFirstKategori = false;
  }

  // dipanggil saat kolom harga beli kehilangan fokus, sejak itu pesan error boleh tampil
  setIsFirstHargaBeli() {
    this.isFirstHargaBeli = false;
  }

  // dipanggil saat kolom harga jual kehilangan fokus, sejak itu pesan error boleh tampil
  setIsFirstHargaJual() {
    this.isFirstHargaJual = false;
  }

  // dipanggil saat kolom stok kehilangan fokus, sejak itu pesan error boleh tampil
  setIsFirstStock() {
    this.isFirstStock = false;
  }

  // jalan saat halaman dibuat, memeriksa login, mengambil daftar kategori, lalu mengisi form dari produk yang diedit
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
    this.isLoading = true; // tampilkan spinner di tombol simpan
    this.cdr.detectChanges(); // pastikan spinner muncul sebelum menunggu respon server

    this.productService.getAllCategory().subscribe(
      (response) => {
        // console.log(response);
        this.productService.kategori = response as any[];
        // ambil referensi daftar kategori dari service
        this.kategoriList = this.productService.kategori;
      },
      (error) => {
        console.error(error.error.message);
      }
    );

    this.productService.getAllProduct().subscribe(
      (response) => {
        this.productService.product = response as any[];
        // params langsung memberi nilai saat disubscribe, jadi isi di dalamnya langsung berjalan
        this.route.params.subscribe((params) => {
          // nilai dari url berupa string walaupun editid dideklarasikan sebagai number
          this.editId = params['id'];

          const product = this.productService.getProductById(this.editId); // produk yang diedit, null kalau id tidak ditemukan

          // form hanya diisi kalau produknya ditemukan
          if (product) {
            this.namaProduk = product.name;
            this.deskripsi = product.description;
            this.hargaBeli = product.purchasePrice;
            this.hargaJual = product.sellingPrice;
            this.stock = product.stock;

            // url gambar dan kategori memakai nilai cadangan kalau produk tidak punya, yaitu teks kosong dan minus satu
            this.selectedKategori = product.kategori || -1;
            this.imageType = product.urlType || 'external';

            if (this.imageType === 'local') {
              this.currentLocalPhotoUrl = product.imageUrl || '';
              this.imageUrl = '';
              this.base64 = '';
            } else {
              this.imageUrl = product.imageUrl || '';
              this.currentLocalPhotoUrl = '';
              this.base64 = '';
            }
          }
        });
        this.isLoading = false; // sembunyikan spinner di tombol simpan
        this.firstLoading = false; // sembunyikan spinner di tombol simpan
        this.cdr.detectChanges();
      },
      (error) => {
        this.isLoading = false; 
        this.firstLoading = false; 
        this.cdr.detectChanges();
        console.error(error.error?.message || error);
      }
    );
  }

  // preview foto lokal: prioritaskan foto baru dari kamera, jika belum ada tampilkan foto lokal lama dari server
  get localPreview(): string {
    return this.base64 || this.currentLocalPhotoUrl;
  }

  // memeriksa isian satu per satu, kalau semuanya benar produk diperbarui lalu kembali ke halaman produk
  saveProduct() {
    // pemeriksaan berurutan, hanya pesan dari pemeriksaan pertama yang gagal yang tampil
    if (this.namaProduk == '') {
      alert('Nama Produk Tidak Boleh Kosong');
    } else if (this.deskripsi == '') {
      alert('Deskripsi Tidak Boleh Kosong!');
    } else if (this.hargaBeli < 0) {
      alert('Harga Beli Tidak Boleh Negatif');
    } else if (this.hargaJual < 0) {
      alert('Harga Jual Tidak Boleh Negatif');
    } else if (this.stock < 0) {
      alert('Stok Tidak Boleh Negatif');
    } else {
      // semua isian lolos, jadi perbarui produk di service berdasarkan id
      // urutan argumen mengikuti parameter updateproduct, harga jual lebih dulu dari harga beli
      // peringatan: kategori dan format url gambar tidak diperiksa di sini
      // this.productService.updateProduct(
      //   this.editId,
      //   this.namaProduk,
      //   this.deskripsi,
      //   this.stock,
      //   this.hargaJual,
      //   this.hargaBeli,
      //   this.imageUrl,
      //   this.selectedKategori
      // );

      // // kembali ke halaman daftar produk
      // this.router.navigate(['/product']);

      const hasNewLocalPhoto = this.imageType === 'local' && this.base64.trim() !== '';
      const hasExistingLocalPhoto = this.imageType === 'local' && this.currentLocalPhotoUrl.trim() !== '';

      let finalImageType: string;
      let imageData: string;

      if (hasNewLocalPhoto) {
        finalImageType = 'local';
        imageData = this.base64;
      } else if (hasExistingLocalPhoto) {
        finalImageType = 'local';
        imageData = this.currentLocalPhotoUrl;
      } else {
        // Jika radio 'Camera' dipilih tanpa memotret dan belum punya foto lokal lama, fallback ke 'external'
        finalImageType = 'external';
        this.imageType = 'external';
        imageData = this.imageUrl.trim();
      }
      this.isLoading = true; // tampilkan spinner di tombol simpan

      this.cdr.detectChanges(); // pastikan spinner muncul sebelum menunggu respon server
      this.productService.updateProduct(
        this.editId,
        this.namaProduk,
        this.deskripsi,
        this.stock,
        this.hargaJual,
        this.hargaBeli,
        imageData,
        this.selectedKategori,
        finalImageType
      ).subscribe(
        (response) => {
          // console.log(response);
          console.log(this.editId + '\n' + this.namaProduk + '\n' + this.deskripsi + '\n' + this.stock + '\n' + this.hargaJual + '\n' + this.hargaBeli + '\n' + imageData + '\n' + this.selectedKategori);
          alert('Produk Berhasil Diubah!');
          this.isLoading = false; // sembunyikan spinner di tombol simpan
          // kembali ke halaman daftar produk
          this.cdr.detectChanges();
          this.router.navigate(['/product']);

        },
        (error) => {
          console.error(error?.error?.message || error);
          this.isLoading = false;
          this.cdr.detectChanges();
          alert('Gagal mengubah produk: ' + (error?.error?.message || 'Terjadi kesalahan koneksi'));
        }
      );
    }
  }

  // true kalau url kosong atau formatnya benar, kosong dianggap valid karena gambar boleh dikosongkan
  checkProductLink(imageUrlQuery: string): boolean {
    // pola regex: diawali http atau https, lalu nama domain, titik, dan akhiran domain
    // peringatan: hanya memeriksa format, bukan memastikan gambarnya benar benar ada
    const url =
      /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b/;

    // url kosong langsung dianggap valid
    if (imageUrlQuery == '') {
      return true;
    } else {
      // test mengembalikan true kalau teks cocok dengan pola
      return url.test(imageUrlQuery);
    }
  }

  async captureImage() {
    const image = await Camera.getPhoto({
      quality: 50,
      resultType: CameraResultType.Base64,
      source: CameraSource.Camera,
    });
    const base64Image = 'data:image/png;base64,' + image.base64String;
    this.base64 = base64Image;
    this.cdr.markForCheck();
  }
}
