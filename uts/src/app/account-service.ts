import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

// satu instance dipakai bersama oleh semua halaman, menangani status login dan data akun melalui backend PHP API
@Service()
export class AccountService {
  // cache data akun aktif di memori (nilai awal/default sebelum diperbarui dari PHP API)
  user = {
    id: 1,
    username: 'admin',
    url_type: "external",
    profile_picture:
      'https://images.alodokter.com/dk0z4ums3/image/upload/v1661753020/attached_image/inilah-cara-merawat-anak-kucing-yang-tepat.jpg',
  };

  // status login awal berdasarkan keberadaan loggedInUserId di localStorage (true jika sudah login)
  isLogin = localStorage.getItem('loggedInUserId') !== null;

  // instance HttpClient untuk mengirim request autentikasi dan profil ke PHP API
  private http = inject(HttpClient);

  // memverifikasi username dan password ke server melalui login.php dan mengembalikan Observable respons API
  checkLogin(user_: string, pass_: string): Observable<any> {
    // logika lama (memori lokal): username dan password dicocokkan dengan objek user lokal
    // if (user_ == this.user.username && pass_ == this.user.password) {
    //   this.isLogin = true;
    //   return true;
    // } else {
    //   return false;
    // }
    // susun header dan body form-urlencoded berisi kredensial login
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('username', user_);
    body.set('password', pass_);
    const urlEncodedData = body.toString();

    // kirim request POST ke endpoint login PHP
    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/login.php", urlEncodedData, { headers });
  }

  // mengambil data profil akun terbaru dari server melalui get_profile.php berdasarkan user_id
  refreshUserData(userId: number): Observable<any> {
    return this.http.get("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_profile.php?user_id=" + userId);
  }

  // mengirim permintaan ganti password (verifikasi password lama & simpan password baru) ke change_password.php
  changePassword(userId: number, oldPass_: string, newPass_: string): Observable<any> {
    // logika lama (memori lokal): password lama dibandingkan dengan data di memori
    // if (
    //   this.user.password == oldPass_
    // ) {
    //   this.user.password = newPass_;
    //   alert("Password berhasil diubah!")
    //   return true;
    // } else {
    //   return false;
    // }
    // susun header dan body form-urlencoded berisi user_id, password lama, dan password baru
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('user_id', userId.toString());
    body.set('old_password', oldPass_);
    body.set('new_password', newPass_);
    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_password.php", urlEncodedData, { headers });
  }

  // mengirim permintaan perubahan username akun ke server melalui change_account.php
  changeUsername(userId: number, username: string) {
    // this.user.username = username;
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('user_id', userId.toString());
    body.set('username', username);
    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_account.php", urlEncodedData, { headers });
  }

  // memperbarui foto profil akun di server (mendukung upload Base64 lokal, foto lokal lama, atau URL eksternal) melalui change_account.php
  changeProfilePicture(userId: number, url: string, url_type: string) {
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    // bersihkan spasi pada nilai gambar dan deteksi apakah gambar berupa upload baru Base64
    const trimmedUrl = (url ?? '').trim();
    const isBase64Upload = url_type === 'local' && trimmedUrl.startsWith('data:image/');

    body.set('user_id', userId.toString());

    if (isBase64Upload) {
      // upload foto baru dari kamera/galeri dalam format data URL Base64
      body.set('url_type', 'local');
      body.set('base_64', trimmedUrl);
    } else if (url_type === 'local' && trimmedUrl !== '') {
      // pertahankan path foto lokal yang sudah tersimpan di server tanpa mengirim ulang base_64
      body.set('url_type', 'local');
      body.set('profile_picture', trimmedUrl);
    } else {
      // gunakan URL eksternal sebagai foto profil
      body.set('url_type', 'external');
      body.set('profile_picture', trimmedUrl);
    }

    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_account.php", urlEncodedData, { headers });
  }

  // memperbarui username dan foto profil sekaligus dalam satu request ke change_account.php
  updateProfile(userId: number, username: string, urlType: string, imageValue: string): Observable<any> {
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    // bersihkan spasi pada input username dan gambar, lalu cek apakah ada upload foto lokal baru (Base64)
    const trimmedUsername = (username ?? '').trim();
    const trimmedImage = (imageValue ?? '').trim();
    const isBase64Upload = urlType === 'local' && trimmedImage.startsWith('data:image/');

    body.set('user_id', userId.toString());
    body.set('username', trimmedUsername);

    if (isBase64Upload) {
      // kirim data URL Base64 untuk disimpan sebagai foto lokal baru di server
      body.set('url_type', 'local');
      body.set('base_64', trimmedImage);
    } else if (urlType === 'local' && trimmedImage !== '') {
      // Pertahankan foto lokal yang sudah tersimpan di server tanpa mengirim ulang base_64
      body.set('url_type', 'local');
      body.set('profile_picture', trimmedImage);
    } else {
      // Fallback ke external jika tidak ada foto baru maupun foto lokal sebelumnya
      body.set('url_type', 'external');
      body.set('profile_picture', trimmedImage);
    }

    return this.http.post(
      "https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_account.php",
      body.toString(),
      { headers }
    );
  }

  // mengambil username akun saat ini dari cache objek user di memori
  getUsername(): string {
    return this.user.username;
  }

  // mengambil url foto profil akun saat ini dari cache objek user di memori
  getProfilePicture(): string {
    return this.user.profile_picture;
  }

  // keluar dari sesi: menjadikan status login false dan menghapus loggedInUserId dari localStorage
  logout() {
    this.isLogin = false;
    localStorage.removeItem('loggedInUserId');
  }
}
