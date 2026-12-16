import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { TabsPage } from './tabs.page';

// rute milik halaman tab
const routes: Routes = [
  {
    // alamat kosong menampilkan halaman tab itu sendiri
    path: '',
    component: TabsPage,
  }
];

// modul routing halaman tab
@NgModule({
  // forchild dipakai karena rute ini ditempel ke rute induk, bukan rute utama aplikasi
  imports: [RouterModule.forChild(routes)],

  // agar direktif router bisa dipakai oleh modul yang mengimpor modul ini
  exports: [RouterModule],
})
export class TabsPageRoutingModule { }
