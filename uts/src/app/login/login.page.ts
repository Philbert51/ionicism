import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AccountService } from '../account-service';
import { AnimationController } from "@ionic/angular";
import { ChangeDetectorRef } from '@angular/core';
import { interval, Subscription } from 'rxjs';
import { ProductService } from '../product-service';

// halaman login, kartu login dan judulnya muncul dengan animasi
@Component({
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  standalone: false,
})
export class LoginPage implements OnInit {
  username = ''; // teks username yang diketik, terhubung dua arah ke input
  password = ''; // teks password yang diketik, terhubung dua arah ke input

  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined; // langganan timer rxjs untuk mengecek status koneksi secara berkala
  offlineModeIntervalCheck: number = 5000; // jeda waktu pengecekan koneksi otomatis dalam milidetik (5 detik)

  isLoading: boolean = false; // true saat menunggu respon dari server, menampilkan spinner di tombol login

  // angular memberikan router, account service, pembuat animasi ionic, change detector, dan product service yang dipakai bersama
  constructor(private router: Router, private accountService: AccountService, public animCtrl: AnimationController, private cdr: ChangeDetectorRef, private productService:ProductService) { }

  // jalan sekali saat halaman dibuat, langsung arahkan ke dashboard kalau pengguna sudah login
  ngOnInit() {
    // kalau sudah login, pindah ke dashboard dan hentikan eksekusi
    if (this.accountService.isLogin) {
      this.router.navigate(['/dashboard']);
      return;
    }
    // perbarui tampilan komponen
    this.cdr.detectChanges();
  }

  // jalan setiap kali sebelum halaman login tampil, cek koneksi awal lalu mulai timer pemantau koneksi
  ionViewWillEnter() {
    // cek koneksi ke server terlebih dahulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        // koneksi tersedia, matikan mode offline lalu perbarui tampilan
        this.offlineMode = false;
        this.cdr.detectChanges();
      },
      (error) => {
        // koneksi gagal, aktifkan mode offline lalu perbarui tampilan
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    // mulai pengecekan koneksi secara berkala
    this.startTimer();
  }

  // memulai timer berkala untuk memantau perubahan status koneksi online dan offline
  startTimer() {
    // hentikan timer sebelumnya jika ada agar tidak menumpuk
    this.timerSubscription?.unsubscribe();

    // jalankan pengecekan koneksi setiap interval offlineModeIntervalCheck
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline dan sekarang online, matikan mode offline lalu putar ulang animasi login
          if (this.offlineMode) {
            this.offlineMode = false;
            this.cdr.detectChanges();
            this.loginAnimation();
          }
        },
        (error) => {
          // jika sebelumnya online dan sekarang offline, aktifkan mode offline lalu perbarui tampilan
          if (!this.offlineMode) {
            this.offlineMode = true;
          }
          this.cdr.detectChanges();
        }
      );
    });
  }

  // jalan setiap kali halaman login ditampilkan, memutar animasi masuk
  ionViewDidEnter() {
    this.loginAnimation();
  }

  // menjalankan animasi muncul pelan dan geser ke atas untuk kartu login lalu judul halaman
  loginAnimation() {
        // ambil elemen kartu login dan judul dari dom
    // as htmlelement memberi tahu typescript bahwa hasilnya pasti ada, padahal queryselector bisa mengembalikan null
    const loginCard = document.querySelector(".login-card") as HTMLElement; // as HTMLElement = trust me bro it will never be null
    const headerText = document.querySelector(".header-section") as HTMLElement;

    // animasi kartu login: muncul pelan, lalu naik ke posisinya
    // setelah animasi naik selesai, judul dimunculkan dengan cara yang sama
    //<animations>
    this.animCtrl.create().addElement(loginCard).duration(700).fromTo("opacity", 0, 1).easing("ease-out").play().then();

    // animasi naik berjalan bersamaan dengan animasi muncul pelan di atas, play mengembalikan promise jadi then menunggu animasi ini selesai
    this.animCtrl.create().addElement(loginCard).duration(500).fromTo("transform", "translateY(70px)", "translateY(0)").easing("ease-out").play().then(() => {
      // judul dimunculkan pelan sambil naik, dijalankan setelah animasi kartu selesai
      this.animCtrl.create().addElement(headerText).duration(300).fromTo("opacity", 0, 1).easing("ease-out").play();
      this.animCtrl.create().addElement(headerText).duration(500).fromTo("transform", "translateY(70px)", "translateY(0)").easing("ease-out").play()
    });
    //</animations>
    // pastikan perubahan tampilan terdeteksi angular
    this.cdr.detectChanges();
  }

  // jalan sebelum halaman ditinggalkan, hentikan timer koneksi lalu kembalikan kartu dan judul menjadi transparan
  ionViewWillLeave() {
    // hentikan timer pemantau koneksi agar tidak terjadi kebocoran memori
    this.timerSubscription?.unsubscribe();
    // ambil lagi elemen kartu login dan judul dari dom
    const loginCard = document.querySelector(".login-card") as HTMLElement; // as HTMLElement = trust me bro it will never be null
    const headerText = document.querySelector(".header-section") as HTMLElement;

    // opacity diatur lewat style langsung, nilainya berupa teks
    loginCard.style.opacity = "0";
    headerText.style.opacity = "0";
  }

  // memeriksa username dan password lewat account service, kalau cocok pindah ke dashboard, kalau tidak tampilkan peringatan
  login() {
    this.isLoading = true; // tampilkan spinner di tombol login
    this.cdr.detectChanges(); // pastikan spinner muncul sebelum menunggu respon server
    
    // kirim kredensial login ke server melalui account service
    this.accountService.checkLogin(this.username, this.password).subscribe(
      (response) => {
        // console.log(response);
        // login berhasil: simpan status login, data pengguna, dan id pengguna ke localstorage
        this.accountService.isLogin = true;
        this.accountService.user = response.data;
        localStorage.setItem('loggedInUserId', response.data.id.toString());
        this.isLoading = false; // sembunyikan spinner di tombol login
        this.cdr.detectChanges(); // pastikan spinner hilang sebelum pindah halaman
        this.router.navigate(['/dashboard']);
      },
      (error) => {
        // login gagal: tampilkan pesan error dari server lalu kembalikan status tombol
        alert('Login gagal: ' + error.error.message);
        this.isLoading = false; // sembunyikan spinner di tombol login
        this.cdr.detectChanges(); // pastikan spinner hilang setelah proses login gagal
      }
    );
  }
}
