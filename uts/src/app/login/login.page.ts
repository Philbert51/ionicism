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
  timerSubscription: Subscription | undefined;
  offlineModeIntervalCheck: number = 5000; // ms

  isLoading: boolean = false; // true saat menunggu respon dari server, menampilkan spinner di tombol login

  // angular memberikan router, account service, dan pembuat animasi dari ionic yang dipakai bersama
  constructor(private router: Router, private accountService: AccountService, public animCtrl: AnimationController, private cdr: ChangeDetectorRef, private productService:ProductService) { }

  // kosong, tidak ada yang perlu disiapkan saat halaman dibuat
  ngOnInit() {
    if (this.accountService.isLogin) {
      this.router.navigate(['/dashboard']);
      return;
    }
    this.cdr.detectChanges();
  }

  ionViewWillEnter() {
    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.cdr.detectChanges();
      },
      (error) => {
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    this.startTimer();
  }

  startTimer() {
    this.timerSubscription?.unsubscribe();

    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // Jika sebelumnya offline, dan sekarang online, set offlineMode ke false
          if (this.offlineMode) {
            this.offlineMode = false;
            this.cdr.detectChanges();
            this.loginAnimation();
          }
        },
        (error) => {
          // Jika sebelumnya online, dan sekarang offline, set offlineMode ke true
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
    this.cdr.detectChanges();
  }

  // jalan sebelum halaman ditinggalkan, kartu dan judul dibuat transparan lagi
  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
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
    
    this.accountService.checkLogin(this.username, this.password).subscribe(
      (response) => {
        // console.log(response);
        this.accountService.isLogin = true;
        this.accountService.user = response.data;
        localStorage.setItem('loggedInUserId', response.data.id.toString());
        this.isLoading = false; // sembunyikan spinner di tombol login
        this.cdr.detectChanges(); // pastikan spinner hilang sebelum pindah halaman
        this.router.navigate(['/dashboard']);
      },
      (error) => {
        alert('Login gagal: ' + error.error.message);
        this.isLoading = false; // sembunyikan spinner di tombol login
        this.cdr.detectChanges(); // pastikan spinner hilang sebelum menunggu respon server
      }
    );
  }
}
