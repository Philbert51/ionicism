import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';

import { LocationPage } from './location.page';

// rute milik halaman lokasi
const routes: Routes = [
  {
    // alamat kosong menampilkan halaman lokasi itu sendiri
    path: '',
    component: LocationPage
  }
];

// modul routing halaman lokasi
@NgModule({
  // forchild dipakai karena rute ini ditempel ke rute induk, bukan rute utama aplikasi
  imports: [RouterModule.forChild(routes)],

  // agar direktif router bisa dipakai oleh modul yang mengimpor modul ini
  exports: [RouterModule],
})
export class LocationPageRoutingModule {}
