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

  offlineMode: boolean = false;
  timerSubscription: Subscription | undefined;
  offlineModeIntervalCheck: number = 5000; // ms

  isFirstLoading: boolean = true; // indikator untuk menampilkan loading pertama kali, dihapus setelah data produk berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data produk, dihapus setelah data produk berhasil dimuat

  // angular memberikan account service yang dipakai bersama
  constructor(
    public accService: AccountService,
    private cdr: ChangeDetectorRef,
    private router: Router,
    private productService: ProductService
  ) { }

  ngOnInit() {
    this.setup();
  }

  ionViewWillEnter() {
    this.setup();
    this.startTimer();
  }

  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
    this.timerSubscription?.unsubscribe();
  }

  setup(){
    this.isLoading = true;
    this.cdr.detectChanges();

    if (!this.accService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }

    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        let loggedInUserId = -1;

        if (localStorage.getItem('loggedInUserId')) {
          loggedInUserId = parseInt(localStorage.getItem('loggedInUserId')!);
        }

        this.offlineMode = false;

        this.accService.refreshUserData(loggedInUserId).subscribe(
          (response) => {
            // console.log(response);
            this.accService.user = response.data;
            // ambil url foto dan username yang tersimpan untuk mengisi form
            this.username = this.accService.user.username;
            this.imageType = this.accService.user.url_type;

            if (this.imageType === 'local') {
              this.currentLocalPhotoUrl = this.accService.user.profile_picture || '';
              this.base64 = '';
              this.url = '';
            } else {
              this.url = this.accService.user.profile_picture || '';
              this.currentLocalPhotoUrl = '';
              this.base64 = '';
            }
            
            this.isLoading = false;
            this.isFirstLoading = false;

            this.cdr.detectChanges();
          },
          (error) => {
            console.error(error.error.message);
          }
        );
      },
      (error) => {
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
  }

  startTimer() {
    this.timerSubscription?.unsubscribe(); // pencegahan kalau fungsi ini dipanggil lebih dari sekali, misal karena ionViewWillEnter dipanggil lagi
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // Jika sebelumnya offline, dan sekarang online, refresh data dashboard
          if (this.offlineMode) {
            this.offlineMode = false;
            this.setup();
            this.cdr.detectChanges();
          }
        },
        (error) => {
          // Jika sebelumnya online, dan sekarang offline, set offlineMode ke true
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
    const trimmedUsername = this.username.trim();
    if (trimmedUsername === '') {
      this.isEmptyUsername = true;
      this.cdr.detectChanges();
      return;
    }
    this.isEmptyUsername = false;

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
      imageData = this.url.trim();
    }

    if (finalImageType === 'external' && !this.isValid()) {
      alert('URL foto profil tidak valid. Perbaiki URL atau kosongkan terlebih dahulu.');
      this.cdr.detectChanges();
      return;
    }

    this.isLoading = true;
    this.cdr.detectChanges();

    this.accService
      .updateProfile(this.accService.user.id, trimmedUsername, finalImageType, imageData)
      .subscribe(
        (response: any) => {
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
          this.isLoading = false;
          this.cdr.detectChanges();
          alert('Berhasil menyimpan profil');
        },
        (error) => {
          this.isLoading = false;
          this.cdr.detectChanges();
          alert('Gagal menyimpan profil: ' + (error?.error?.message || 'Terjadi kesalahan koneksi'));
        }
      );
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


  // mengganti password, password baru dan konfirmasi harus sama lalu password lama diperiksa oleh account service
  changePassword() {
    if (this.newPassword != this.confirmPassword) {
      this.isError = true;
      this.errormsg = 'Password baru dan konfirmasi tidak sama';
      this.cdr.markForCheck();
      return;
    }

    this.accService
      .changePassword(
        this.accService.user.id,
        this.oldPassword,
        this.newPassword,
      )
      .subscribe(
        (response: any) => {
          // password lama benar, jadi chip error disembunyikan
          this.isError = false;
          this.cdr.markForCheck();
          this.oldPassword = '';
          this.newPassword = '';
          this.confirmPassword = '';
          alert('Berhasil mengganti password');
        },
        (error) => {
          // password lama salah, jadi chip error ditampilkan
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
