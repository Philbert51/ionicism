import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

// daftar rute utama aplikasi pada level root, dicocokkan dari atas ke bawah;
// seluruh halaman didaftarkan langsung di sini dan dimuat secara lazy (loadChildren)
const routes: Routes = [
  {
    // alamat kosong langsung dialihkan ke halaman login
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    // halaman ringkasan dashboard penjualan
    path: 'dashboard',
    loadChildren: () =>
      import('./dashboard/dashboard.module').then(
        (m) => m.DashboardPageModule,
      ),
  },
  {
    // halaman pemesanan / kasir
    path: 'order',
    loadChildren: () =>
      import('./order/order.module').then((m) => m.OrderPageModule),
  },
  {
    // halaman riwayat transaksi
    path: 'transactionhistory',
    loadChildren: () =>
      import('./transactionhistory/transactionhistory.module').then(
        (m) => m.TransactionhistoryPageModule,
      ),
  },
  {
    // halaman manajemen produk (daftar, tambah, dan edit produk)
    path: 'product',
    loadChildren: () =>
      import('./product/product.module').then((m) => m.ProductPageModule),
  },
  {
    // halaman pengaturan aplikasi (mis. tema gelap/terang)
    path: 'settings',
    loadChildren: () =>
      import('./settings/settings.module').then((m) => m.SettingsPageModule),
  },
  {
    // halaman profil dan ubah data akun pengguna
    path: 'profile',
    loadChildren: () =>
      import('./profile/profile.module').then((m) => m.ProfilePageModule),
  },
  {
    // halaman informasi tentang aplikasi
    path: 'about',
    loadChildren: () =>
      import('./about/about.module').then((m) => m.AboutPageModule), 
  },
  {
    // halaman masuk (autentikasi pengguna)
    path: "login",
    loadChildren: () =>
      import('./login/login.module').then((m) => m.LoginPageModule),
  },
  {
    // halaman daftar/peta lokasi toko
    path: 'location',
    loadChildren: () => import('./location/location.module').then( m => m.LocationPageModule)
  }

];

// modul routing utama aplikasi
@NgModule({
  imports: [
    // preloadallmodules membuat semua modul lazy dimuat di latar belakang setelah aplikasi berjalan
    RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })
  ],

  // agar direktif router bisa dipakai oleh modul yang mengimpor modul ini
  exports: [RouterModule]
})
export class AppRoutingModule { }
