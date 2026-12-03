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
  isLogin = true;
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

    return this.http.post("http://70.153.25.84/simobile/login.php", urlEncodedData, { headers });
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

    return this.http.post("http://70.153.25.84/simobile/change_password.php", urlEncodedData, { headers });
  }

  // mengganti username akun
  changeUsername(username : string) {
    this.user.username = username;
  }

  // mengambil username akun saat ini
  getUsername(): string {
    return this.user.username;
  }

  // mengganti url foto profil akun
  changeProfilePicture(url : string) {
    this.user.profile_picture = url;
  }

  // mengambil url foto profil akun saat ini
  getProfilePicture(): string {
    return this.user.profile_picture;
  }

  // keluar dengan menjadikan status login false, halaman yang memeriksa status ini akan mengarahkan kembali ke login
  logout() {
    this.isLogin = false;
  }
}
