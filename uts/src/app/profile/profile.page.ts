import { Component, OnInit } from '@angular/core';
import { AccountService } from '../account-service';
import { ChangeDetectorRef } from '@angular/core';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { Router } from '@angular/router';
import { interval, Subscription } from 'rxjs';
import {ProductService} from '../product-service';


// halaman profil, untuk mengganti foto profil, username, dan password
@Component({
  selector: 'app-profile',
  templateUrl: './profile.page.html',
  styleUrls: ['./profile.page.scss'],
  standalone: false,
})
export class ProfilePage implements OnInit {
  username: string = ''; // username yang diedit, diisi dari account service dan terhubung dua arah ke input
  oldPassword: string = ''; // password lama yang diketik, diperiksa oleh account service sebelum password diganti
  newPassword: string = ''; // password baru yang diketik
  confirmPassword: string = ''; // pengetikan ulang password baru, harus sama dengan newpassword

  imageType: string = 'external'; // tipe gambar, bisa "external" atau "local", diisi dari account service dan terhubung dua arah ke radio button
  url: string = ''; // url foto profil eksternal, diisi dari account service dan terhubung dua arah ke textarea
  currentLocalPhotoUrl: string = ''; // URL foto profil lokal yang sudah tersimpan di server (hanya untuk preview & mempertahankan foto lama)
  base64: string = ''; // base64 string khusus untuk foto BARU yang diambil dari kamera
  isError: boolean = false; // true kalau ada error saat mengganti password, memunculkan chip error
  errormsg: string = ''; // pesan error yang ditampilkan di chip error, diisi saat ada error

  isEmptyUsername: boolean = false; // true kalau username dikosongkan saat menyimpan, memunculkan chip error

  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined; // langganan timer rxjs untuk mengecek status koneksi secara berkala
  offlineModeIntervalCheck: number = 5000; // jeda waktu pengecekan koneksi otomatis dalam milidetik (5 detik)

  isFirstLoading: boolean = true; // indikator untuk menandai pemuatan pertama kali, menjadi false setelah data profil berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat atau menyimpan data profil

  // angular menyuntikkan account service, change detector, router, dan product service yang dipakai bersama
  constructor(
    public accService: AccountService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private productService: ProductService
  ) { }

  // jalan sekali saat halaman dibuat, langsung memuat data profil pengguna
  ngOnInit() {
    this.setup();
  }

  // jalan setiap kali halaman profil akan ditampilkan, muat ulang data profil dan mulai timer pemantau koneksi
  ionViewWillEnter() {
    this.setup();
    this.startTimer();
  }

  // jalan sebelum halaman ditinggalkan, hentikan timer pemantau koneksi agar tidak terjadi kebocoran memori
  ionViewWillLeave() {
    // hentikan timer pemantau koneksi
    this.timerSubscription?.unsubscribe();
  }

  // memeriksa status login dan koneksi, lalu mengambil data profil terbaru pengguna dari server
  setup(){
    // aktifkan indikator loading sebelum proses pengecekan dimulai
    this.isLoading = true;
    this.cdr.detectChanges();

    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi
    if (!this.accService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi ke server terlebih dahulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        // ambil id pengguna yang tersimpan di localstorage jika tersedia
        let loggedInUserId = -1;

        if (localStorage.getItem('loggedInUserId')) {
          loggedInUserId = parseInt(localStorage.getItem('loggedInUserId')!);
        }

        // koneksi tersedia, matikan mode offline
        this.offlineMode = false;

        // ambil data pengguna terbaru dari server berdasarkan id
        this.accService.refreshUserData(loggedInUserId).subscribe(
          (response) => {
            // console.log(response);
            this.accService.user = response.data;
            // ambil tipe gambar, foto profil, dan username yang tersimpan untuk mengisi form
            this.username = this.accService.user.username;
            this.imageType = this.accService.user.url_type;

            // isi field foto sesuai tipe gambar lokal atau eksternal
            if (this.imageType === 'local') {
              this.currentLocalPhotoUrl = this.accService.user.profile_picture || '';
              this.base64 = '';
              this.url = '';
            } else {
              this.url = this.accService.user.profile_picture || '';
              this.currentLocalPhotoUrl = '';
              this.base64 = '';
            }
            
            // matikan indikator loading dan tandai pemuatan pertama selesai
            this.isLoading = false;
            this.isFirstLoading = false;

            this.cdr.detectChanges();
          },
          (error) => {
            // catat pesan error ke console jika gagal mengambil data profil
            console.error(error.error.message);
          }
        );
      },
      (error) => {
        // koneksi gagal, aktifkan mode offline lalu perbarui tampilan
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
  }

  // memulai timer berkala untuk memantau perubahan status koneksi online dan offline
  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline dan sekarang online, matikan mode offline lalu muat ulang data profil
          if (this.offlineMode) {
            this.offlineMode = false;
            this.setup();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // jika sebelumnya online dan sekarang offline, aktifkan mode offline lalu perbarui tampilan
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  // true kalau url foto kosong atau formatnya benar, dipakai layar untuk memilih foto dan memunculkan chip error
  // peringatan: hanya memeriksa format url, bukan memastikan gambarnya benar benar ada
  isValid(): boolean {
    // pola regex: diawali http atau https, lalu nama domain, titik, dan akhiran domain
    const url =
      /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b/;

    // test mengembalikan true kalau teks cocok dengan pola, url kosong juga dianggap valid
    return url.test(this.url) || this.url == '';
  }

  // preview foto lokal: prioritaskan foto baru hasil kamera, jika belum ada tampilkan foto lokal lama dari server
  get localPreview(): string {
    return this.base64 || this.currentLocalPhotoUrl;
  }

  // menyimpan username dan foto profil ke account service dalam satu request
  saveProfile() {
    // validasi username tidak boleh kosong setelah spasi di awal dan akhir dihapus
    const trimmedUsername = this.username.trim();
    if (trimmedUsername === '') {
      this.isEmptyUsername = true;
      this.cdr.detectChanges();
      return;
    }
    this.isEmptyUsername = false;

    // periksa apakah pengguna mengambil foto kamera baru atau mempertahankan foto lokal yang sudah tersimpan
    const hasNewLocalPhoto = this.imageType === 'local' && this.base64.trim() !== '';
    const hasExistingLocalPhoto = this.imageType === 'local' && this.currentLocalPhotoUrl.trim() !== '';

    let finalImageType: string;
    let imageData: string;

    // tentukan tipe gambar akhir dan data foto yang akan dikirim ke server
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
      imageData = this.url.trim();
    }

    // pastikan format url foto eksternal valid sebelum dikirim ke server
    if (finalImageType === 'external' && !this.isValid()) {
      alert('URL foto profil tidak valid. Perbaiki URL atau kosongkan terlebih dahulu.');
      this.cdr.detectChanges();
      return;
    }

    // aktifkan indikator loading selama proses penyimpanan ke server
    this.isLoading = true;
    this.cdr.detectChanges();

    // kirim perubahan profil ke server melalui account service
    this.accService
      .updateProfile(this.accService.user.id, trimmedUsername, finalImageType, imageData)
      .subscribe(
        (response: any) => {
          // sinkronkan data pengguna dan field form dengan respon terbaru dari server
          if (response?.data) {
            this.accService.user = response.data;
            this.username = response.data.username;
            this.imageType = response.data.url_type;

            if (this.imageType === 'local') {
              this.currentLocalPhotoUrl = response.data.profile_picture || '';
              this.base64 = '';
              this.url = '';
            } else {
              this.url = response.data.profile_picture || '';
              this.currentLocalPhotoUrl = '';
              this.base64 = '';
            }
          }
          // matikan indikator loading dan tampilkan notifikasi berhasil
          this.isLoading = false;
          this.cdr.detectChanges();
          alert('Berhasil menyimpan profil');
        },
        (error) => {
          // matikan indikator loading dan tampilkan pesan error jika gagal menyimpan
          this.isLoading = false;
          this.cdr.detectChanges();
          alert('Gagal menyimpan profil: ' + (error?.error?.message || 'Terjadi kesalahan koneksi'));
        }
      );
  }

  // membuka kamera perangkat melalui capacitor untuk mengambil foto profil baru dalam format base64
  async captureImage() {
    const image = await Camera.getPhoto({
      quality: 50,
      resultType: CameraResultType.Base64,
      source: CameraSource.Camera,
    });
    // tambahkan prefix data uri agar foto hasil kamera bisa langsung ditampilkan di preview dan dikirim ke server
    const base64Image = 'data:image/png;base64,' + image.base64String;
    this.base64 = base64Image;
    // tandai komponen agar angular memperbarui tampilan preview foto
    this.cdr.markForCheck();
  }


  // mengganti password, password baru dan konfirmasi harus sama lalu password lama diperiksa oleh account service
  changePassword() {
    // validasi kecocokan password baru dengan konfirmasi sebelum mengirim ke server
    if (this.newPassword != this.confirmPassword) {
      this.isError = true;
      this.errormsg = 'Password baru dan konfirmasi tidak sama';
      this.cdr.markForCheck();
      return;
    }

    // kirim permintaan penggantian password ke server melalui account service
    this.accService
      .changePassword(
        this.accService.user.id,
        this.oldPassword,
        this.newPassword,
      )
      .subscribe(
        (response: any) => {
          // password lama benar, jadi chip error disembunyikan dan seluruh input dikosongkan
          this.isError = false;
          this.cdr.markForCheck();
          this.oldPassword = '';
          this.newPassword = '';
          this.confirmPassword = '';
          alert('Berhasil mengganti password');
        },
        (error) => {
          // gagal mengganti password (field kosong atau password lama salah), tampilkan pesan error pada chip
          this.isError = true;
          if (
            error.error.message ==
            'Field user_id, old_password, dan new_password wajib diisi'
          ) {
            this.errormsg = 'Mohon isi semua field';
          } else {
            this.errormsg = error.error.message;
          }
          this.cdr.markForCheck();
        },
      );
  }
}
