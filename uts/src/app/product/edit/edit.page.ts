import { Component, OnInit } from '@angular/core';
import { ProductService } from '../../product-service';
import { ActivatedRoute, Router } from '@angular/router';
import { AccountService } from '../../account-service';
import { ChangeDetectorRef } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { interval, Subscription } from 'rxjs';

// halaman untuk mengubah data produk yang sudah ada
@Component({
  selector: 'app-edit',
  templateUrl: './edit.page.html',
  styleUrls: ['./edit.page.scss'],
  standalone: false,
})
export class EditPage implements OnInit {
  // angular menyuntikkan service produk, route aktif, router, account service, dan change detector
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

  imageUrl: string = ''; // alamat URL gambar produk eksternal, boleh dikosongkan
  imageType: string = 'external'; // jenis sumber gambar: "external" (URL) atau "local" (foto kamera/lokal di server), terhubung dua arah ke radio button
  currentLocalPhotoUrl: string = ''; // URL foto produk lokal yang sebelumnya sudah tersimpan di server (dipertahankan bila tidak memotret foto baru)
  base64: string = ''; // string data URI base64 khusus untuk foto BARU yang diambil dari kamera, prioritas lebih tinggi dari currentLocalPhotoUrl

  deskripsi: string = ''; // deskripsi produk

  selectedKategori: number = -1; // id kategori yang dipilih, minus satu berarti belum dipilih

  kategoriList: any[] = []; // daftar kategori dari service, setiap entri berisi id dan nama kategori

  isFirstNamaProduk: boolean = true; // true selama kolom nama belum pernah ditinggalkan, supaya pesan error tidak muncul sebelum pengguna mengisi
  isFirstDeskripsi: boolean = true; // true selama kolom deskripsi belum pernah ditinggalkan
  isFirstKategori: boolean = true; // true sampai pilihan kategori pernah ditutup
  isFirstHargaBeli: boolean = true; // true sampai kolom harga beli pernah ditinggalkan
  isFirstHargaJual: boolean = true; // true sampai kolom harga jual pernah ditinggalkan
  isFirstStock: boolean = true; // true sampai kolom stok pernah ditinggalkan
  isLoading: boolean = false; // true saat memuat data awal ataupun menyimpan perubahan ke server: menonaktifkan input form dan menampilkan spinner sesuai status firstLoading
  firstLoading: boolean = true; // true selama pemuatan data awal di ngOnInit: bersama isLoading menampilkan spinner utama di atas form, dan saat false menampilkan spinner di tombol simpan

  offlineModeIntervalCheck: number = 5000; // interval pengecekan koneksi ke server dalam milidetik (5 detik)
  offlineMode: boolean = false; // penanda status offline; true menyembunyikan daftar produk dan menampilkan pesan offline
  timerSubscription: Subscription | undefined; // menyimpan subscription interval pengecekan koneksi agar bisa dihentikan saat keluar halaman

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

  // jalan saat halaman dibuat, memeriksa login, mengambil daftar kategori dan produk dari server, lalu mengisi form dari produk yang diedit
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi fungsi
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.inisialisasi(); // ambil data kategori dan produk dari server, lalu isi form
        this.cdr.detectChanges(); // perbarui tampilan segera setelah status koneksi diketahui

      },
      (error) => {
        // console.error('Tidak ada koneksi ke server:', error);
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    this.startTimer(); // mulai interval pengecekan koneksi ke server setiap 5 detik
  }

  // inisialisasi
  inisialisasi() {
    this.cdr.detectChanges();
    this.isLoading = true; // aktifkan loading awal (menampilkan spinner utama di atas form dan menonaktifkan input)
    this.cdr.detectChanges(); // pastikan spinner awal muncul sebelum menunggu respon server

    // ambil daftar kategori terbaru dari server untuk dropdown kategori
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

    // ambil daftar produk terbaru dari server agar data yang diedit selalu mutakhir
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

            // kategori dan tipe gambar memakai nilai cadangan kalau produk tidak punya, yaitu minus satu dan "external"
            this.selectedKategori = product.kategori || -1;
            this.imageType = product.urlType || 'external';

            if (this.imageType === 'local') {
              // produk memakai foto lokal di server: simpan URL lama ke currentLocalPhotoUrl dan kosongkan imageUrl serta base64 foto baru
              this.currentLocalPhotoUrl = product.imageUrl || '';
              this.imageUrl = '';
              this.base64 = '';
            } else {
              // produk memakai gambar eksternal: isi imageUrl dan kosongkan state foto lokal
              this.imageUrl = product.imageUrl || '';
              this.currentLocalPhotoUrl = '';
              this.base64 = '';
            }
          }
        });
        this.isLoading = false; // matikan status loading awal dan aktifkan kembali input form
        this.firstLoading = false; // tandai pemuatan awal selesai agar loading berikutnya menampilkan spinner di tombol simpan
        this.cdr.detectChanges(); // perbarui tampilan setelah data produk selesai dimuat
      },
      (error) => {
        // matikan indikator loading awal dan tampilkan pesan error di konsol jika gagal mengambil produk
        this.isLoading = false;
        this.firstLoading = false;
        this.cdr.detectChanges();
        console.error(error.error?.message || error);
      }
    );
  }

  startTimer() {
    this.timerSubscription?.unsubscribe();
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          this.offlineMode = false;
          this.cdr.detectChanges(); // perbarui tampilan segera setelah status koneksi diketahui
        },
        (error) => {
          this.offlineMode = true;
          this.cdr.detectChanges(); // perbarui tampilan segera setelah status koneksi diketahui
        }
      );
    });
  }

  // getter untuk pratinjau foto lokal di template: prioritaskan foto baru (base64) dari kamera, jika belum memotret tampilkan foto lokal lama dari server (currentLocalPhotoUrl)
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

      // cek apakah pengguna mengambil foto baru dari kamera (base64) atau masih memiliki foto lokal lama di server
      const hasNewLocalPhoto = this.imageType === 'local' && this.base64.trim() !== '';
      const hasExistingLocalPhoto = this.imageType === 'local' && this.currentLocalPhotoUrl.trim() !== '';

      // tipe gambar final dan payload gambar (base64 atau URL) yang akan dikirim ke server
      let finalImageType: string;
      let imageData: string;

      if (hasNewLocalPhoto) {
        // unggah foto baru hasil kamera dalam format base64 dengan tipe "local"
        finalImageType = 'local';
        imageData = this.base64;
      } else if (hasExistingLocalPhoto) {
        // pertahankan URL foto lokal lama yang sudah tersimpan di server tanpa mengunggah ulang
        finalImageType = 'local';
        imageData = this.currentLocalPhotoUrl;
      } else {
        // jika tipe "external" dipilih, atau radio "Camera" dipilih tanpa memotret dan belum punya foto lokal lama, fallback ke "external"
        finalImageType = 'external';
        this.imageType = 'external';
        imageData = this.imageUrl.trim();
      }
      this.isLoading = true; // nonaktifkan input form dan tampilkan spinner di tombol simpan (karena firstLoading sudah false)

      this.cdr.detectChanges(); // pastikan spinner muncul sebelum menunggu respon server
      // kirim pembaruan produk ke server (base64 dikirim lewat field base_64 bila unggah foto baru, selain itu lewat imageUrl)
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
          // perbarui tampilan lalu kembali ke halaman daftar produk
          this.cdr.detectChanges();
          this.router.navigate(['/product']);

        },
        (error) => {
          // catat error di konsol, matikan spinner, perbarui tampilan, lalu beri tahu pengguna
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

  // membuka kamera perangkat melalui Capacitor Camera untuk mengambil foto baru produk dalam format base64
  async captureImage() {
    // ambil foto langsung dari kamera dengan kualitas 50% dan hasil berupa string base64
    const image = await Camera.getPhoto({
      quality: 50,
      resultType: CameraResultType.Base64,
      source: CameraSource.Camera,
    });
    // tambahkan prefix data URI PNG agar langsung tampil di localPreview dan siap diunggah saat disimpan
    const base64Image = 'data:image/png;base64,' + image.base64String;
    this.base64 = base64Image;
    // beri tahu Angular untuk memeriksa ulang tampilan agar pratinjau foto baru segera muncul
    this.cdr.markForCheck();
  }
}
