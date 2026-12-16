import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

// satu instance dipakai bersama oleh semua halaman, jadi status login dan data akun sama di seluruh aplikasi
@Service()
export class AccountService {
  user = { // data akun yang sedang dipakai, hanya tersimpan di memori
    id: 1,
    username: 'admin',
    url_type: "external",
    profile_picture:
      'https://images.alodokter.com/dk0z4ums3/image/upload/v1661753020/attached_image/inilah-cara-merawat-anak-kucing-yang-tepat.jpg',
  };

  // BYPASS LOGIN UNTUK MEMUDAHKAN TESTING
  isLogin = localStorage.getItem('loggedInUserId') !== null; // true kalau sudah login, false kalau belum login

  private http = inject(HttpClient);

  // memeriksa username dan password, kalau cocok maka status login menjadi true
  checkLogin(user_: string, pass_: string): Observable<any> {
    // username dan password harus sama dengan data akun
    // if (user_ == this.user.username && pass_ == this.user.password) {
    //   this.isLogin = true;
    //   return true;
    // } else {
    //   return false;
    // }
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('username', user_);
    body.set('password', pass_);
    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/login.php", urlEncodedData, { headers });
  }

  refreshUserData(userId: number): Observable<any> {
    return this.http.get("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_profile.php?user_id=" + userId);
  }

  // mengganti password kalau password lama benar, mengembalikan true kalau berhasil
  changePassword(userId: number, oldPass_: string, newPass_: string): Observable<any> {
    // password lama harus sama dengan password yang tersimpan
    // if (
    //   this.user.password == oldPass_
    // ) {
    //   this.user.password = newPass_;
    //   alert("Password berhasil diubah!")
    //   return true;
    // } else {
    //   return false;
    // }
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('user_id', userId.toString());
    body.set('old_password', oldPass_);
    body.set('new_password', newPass_);
    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_password.php", urlEncodedData, { headers });
  }

  // mengganti username akun
  changeUsername(userId: number, username: string) {
    // this.user.username = username;
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    body.set('user_id', userId.toString());
    body.set('username', username);
    const urlEncodedData = body.toString();

    return this.http.post("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/change_account.php", urlEncodedData, { headers });
  }

  // mengganti url foto profil akun
  changeProfilePicture(userId: number, url: string, url_type: string) {
    const headers = new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' });
    const body = new URLSearchParams();
    const trimmedUrl = (url ?? '').trim();
    const isBase64Upload = url_type === 'local' && trimmedUrl.startsWith('data:image/');

    body.set('user_id', userId.toString());

    if (isBase64Upload) {
      body.set('url_type', 'local');
      body.set('base_64', trimmedUrl);
    } else if (url_type === 'local' && trimmedUrl !== '') {
      body.set('url_type', 'local');
      body.set('profile_picture', trimmedUrl);
    } else {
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
    const trimmedUsername = (username ?? '').trim();
    const trimmedImage = (imageValue ?? '').trim();
    const isBase64Upload = urlType === 'local' && trimmedImage.startsWith('data:image/');

    body.set('user_id', userId.toString());
    body.set('username', trimmedUsername);

    if (isBase64Upload) {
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

  // mengambil username akun saat ini
  getUsername(): string {
    return this.user.username;
  }

  // mengambil url foto profil akun saat ini
  getProfilePicture(): string {
    return this.user.profile_picture;
  }

  // keluar dengan menjadikan status login false, halaman yang memeriksa status ini akan mengarahkan kembali ke login
  logout() {
    this.isLogin = false;
    localStorage.removeItem('loggedInUserId');
  }
}
