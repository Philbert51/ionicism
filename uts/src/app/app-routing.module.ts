import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

// Perhatiannnn
// Jika mencari modul router asli, ke bagian tabs/tabs-routing.module.ts, karena semua halaman berada di dalam tab dan dimuat secara lazy dari modul tab. 
// Modul ini hanya mendaftarkan rute utama aplikasi, dan semua halaman berada di dalam tab.
const routes: Routes = [
  // daftar rute utama aplikasi, dicocokkan dari atas ke bawah
  {
    // alamat kosong langsung dialihkan ke halaman login
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },
  {
    path: 'dashboard',
    loadChildren: () =>
      import('./dashboard/dashboard.module').then(
        (m) => m.DashboardPageModule,
      ),
  },
  {
    path: 'order',
    loadChildren: () =>
      import('./order/order.module').then((m) => m.OrderPageModule),
  },
  {
    path: 'transactionhistory',
    loadChildren: () =>
      import('./transactionhistory/transactionhistory.module').then(
        (m) => m.TransactionhistoryPageModule,
      ),
  },
  {
    path: 'product',
    loadChildren: () =>
      import('./product/product.module').then((m) => m.ProductPageModule),
  },
  {
    path: 'settings',
    loadChildren: () =>
      import('./settings/settings.module').then((m) => m.SettingsPageModule),
  },
  {
    path: 'profile',
    loadChildren: () =>
      import('./profile/profile.module').then((m) => m.ProfilePageModule),
  },
  {
    path: 'about',
    loadChildren: () =>
      import('./about/about.module').then((m) => m.AboutPageModule), 
  },
  {
    path: "login",
    loadChildren: () =>
      import('./login/login.module').then((m) => m.LoginPageModule),
  },  {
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
