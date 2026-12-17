import { Component, OnInit } from '@angular/core';
import { ProductService } from '../../product-service';
import { ActivatedRoute, Router } from '@angular/router';
import { AccountService } from '../../account-service';
import { ChangeDetectorRef } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { interval, Subscription } from 'rxjs';

// halaman untuk menambah produk baru
@Component({
  selector: 'app-create',
  templateUrl: './create.page.html',
  styleUrls: ['./create.page.scss'],
  standalone: false,
})
export class CreatePage implements OnInit {
  namaProduk: string = ''; // nama produk, terhubung dua arah ke input
  hargaBeli: number = 1; // harga beli produk
  hargaJual: number = 1; // harga jual produk
  stock: number = 1; // stok awal produk

  imageUrl: string = ''; // alamat URL gambar eksternal produk, boleh dikosongkan
  imageType: string = 'external'; // jenis sumber gambar: "external" (URL) atau "local" (foto kamera), default "external" dan terhubung dua arah ke radio button
  base64: string = ''; // string data URI base64 hasil foto dari kamera untuk pratinjau di layar dan diunggah ke server saat jenis gambar "local"

  deskripsi: string = ''; // deskripsi produk
  selectedKategori: number = -1; // id kategori yang dipilih, minus satu berarti belum dipilih

  kategoriList: any[] = []; // daftar kategori dari service, setiap entri berisi id dan nama kategori

  isFirstNamaProduk: boolean = true; // true selama kolom nama belum pernah ditinggalkan, supaya pesan error tidak muncul sebelum pengguna mengisi
  isFirstDeskripsi: boolean = true; // true selama kolom deskripsi belum pernah ditinggalkan
  isFirstKategori: boolean = true; // true sampai pilihan kategori pernah ditutup
  isFirstHargaBeli: boolean = true; // true sampai kolom harga beli pernah ditinggalkan
  isFirstHargaJual: boolean = true; // true sampai kolom harga jual pernah ditinggalkan
  isFirstStock: boolean = true; // true sampai kolom stok pernah ditinggalkan

  isLoading: boolean = false; // true saat mengirim produk baru ke server: menonaktifkan input form dan menampilkan spinner di tombol simpan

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

  // angular menyuntikkan service produk, router, route aktif, account service, dan change detector
  constructor(
    private productService: ProductService,
    private router: Router,
    private route: ActivatedRoute,
    private accountService: AccountService,
    private cdr: ChangeDetectorRef
  ) { }

  ionViewWillLeave() {
    // hentikan interval pengecekan koneksi saat meninggalkan halaman agar tidak menumpuk
    if (this.timerSubscription) {
      this.timerSubscription.unsubscribe();
    }
  }

  // jalan saat halaman dibuat, memeriksa login dan mengambil daftar kategori dari server untuk pilihan di layar
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
    }

    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.cdr.detectChanges(); // perbarui tampilan segera setelah status koneksi diketahui
        // ambil seluruh daftar kategori dari server agar dropdown kategori selalu terisi
        this.productService.getAllCategory().subscribe(
          (response) => {
            // console.log(response);
            this.productService.kategori = response as any[];
            // ambil referensi daftar kategori dari service
            this.kategoriList = this.productService.kategori;
            this.cdr.detectChanges(); // perbarui tampilan segera setelah daftar kategori diterima dari server
          },
          (error) => {
            // catat pesan error di konsol jika gagal mengambil daftar kategori
            console.error(error.error.message);
          }
        );

        // ambil referensi daftar kategori dari service
        // this.kategoriList = this.productService.kategori;
      },
      (error) => {
        this.offlineMode = true;
        this.cdr.detectChanges(); // perbarui tampilan segera setelah status koneksi diketahui
      }
    );
    this.startTimer(); // mulai interval pengecekan koneksi ke server setiap 5 detik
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

  // memeriksa isian satu per satu, kalau semuanya benar produk ditambahkan lalu kembali ke halaman produk
  createProduct() {
    // pemeriksaan berurutan, hanya pesan dari pemeriksaan pertama yang gagal yang tampil
    if (this.namaProduk == '') {
      alert('Nama Produk Tidak Boleh Kosong');
    } else if (this.deskripsi == '') {
      alert('Deskripsi Tidak Boleh Kosong!');
    } else if (this.hargaBeli <= 0) {
      alert('Harga Beli Harus Lebih Besar Dari 0');
    } else if (this.hargaJual <= 0) {
      alert('Harga Jual Harus Lebih Besar Dari 0');
    } else if (this.stock <= 0) {
      alert('Stok Harus Lebih Besar Dari 0');
    } else if (this.selectedKategori == -1 || this.selectedKategori == null) {
      alert('Kategori Harus Dipilih');
    } else {
      // semua isian lolos, jadi simpan produk baru ke service
      // urutan argumen mengikuti parameter addproduct, harga jual lebih dulu dari harga beli
      // peringatan: format url gambar tidak diperiksa di sini, jadi url yang tidak valid tetap tersimpan
      // this.productService.addProduct(
      //   this.namaProduk,
      //   this.deskripsi,
      //   this.stock,
      //   this.hargaJual,
      //   this.hargaBeli,
      //   this.imageUrl,
      //   this.selectedKategori
      // );
      // cek apakah pengguna memilih tipe gambar "local" (kamera) dan sudah mengambil foto base64
      const hasLocalPhoto = this.imageType === 'local' && this.base64.trim() !== '';
      // jika tipe "local" tetapi belum memotret foto, fallback ke "external" agar server memprosesnya sebagai URL
      const finalImageType = hasLocalPhoto ? 'local' : 'external';
      // tentukan data gambar yang dikirim: string base64 untuk foto lokal kamera atau imageUrl untuk URL eksternal
      const imageData = hasLocalPhoto ? this.base64 : this.imageUrl;
      this.isLoading = true; // nonaktifkan input form dan tampilkan spinner di tombol simpan
      this.cdr.detectChanges(); // pastikan spinner muncul sebelum menunggu respon server

      // kirim produk baru ke server (base64 dikirim lewat field base_64 saat finalImageType "local", selain itu lewat imageUrl)
      this.productService.addProduct(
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
          alert('Produk Berhasil Ditambahkan!');
          // perbarui tampilan, arahkan kembali ke halaman daftar produk, lalu matikan indikator loading
          this.cdr.detectChanges();
          this.router.navigate(['/product']);
          this.isLoading = false; // sembunyikan spinner di tombol simpan

        },
        (error) => {
          // tampilkan pesan error dari server di konsol dan matikan indikator loading
          console.error(error.error.message);
          this.isLoading = false;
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

  // membuka kamera perangkat melalui Capacitor Camera untuk mengambil foto produk dalam format base64
  async captureImage() {
    // ambil foto langsung dari kamera dengan kualitas 50% dan hasil berupa string base64
    const image = await Camera.getPhoto({
      quality: 50,
      resultType: CameraResultType.Base64,
      source: CameraSource.Camera,
    });
    // tambahkan prefix data URI PNG agar bisa langsung dipakai untuk pratinjau gambar dan diunggah ke server
    const base64Image = 'data:image/png;base64,' + image.base64String;
    this.base64 = base64Image;
    // beri tahu Angular untuk memeriksa ulang tampilan agar pratinjau foto segera tampil
    this.cdr.markForCheck();
  }
}
