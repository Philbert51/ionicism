import { NgModule } from '@angular/core';
import { Routes, RouterModule } from '@angular/router';
import { TabsPage } from './tabs.page';

// rute tab: komponen tabs menjadi kerangka dan setiap halaman menjadi anak yang tampil di dalamnya
const routes: Routes = [
  {
    // alamat kosong menampilkan kerangka tab, rute di dalam children tampil di dalam kerangka ini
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
