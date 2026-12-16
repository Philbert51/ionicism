import { NgModule, isDevMode } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';

import { IonicModule, IonicRouteStrategy } from '@ionic/angular/lazy';

import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { ServiceWorkerModule } from '@angular/service-worker';

// modul utama aplikasi, mendaftarkan komponen akar dan modul yang dibutuhkan
@NgModule({
  // komponen yang dimiliki modul ini
  declarations: [AppComponent],

  // modul yang dibutuhkan: browser, ionic, routing aplikasi, dan ServiceWorkerModule untuk dukungan PWA (cache aset & mode offline)
  imports: [BrowserModule, IonicModule.forRoot(), AppRoutingModule, 
      // mendaftarkan service worker PWA (ngsw-worker.js) milik Angular
      ServiceWorkerModule.register('ngsw-worker.js', {
        // hanya diaktifkan saat build produksi (nonaktif saat mode development)
        enabled: !isDevMode(),
        // daftarkan service worker segera setelah aplikasi stabil, atau maksimal setelah 30 detik (mana yang lebih dulu)
        registrationStrategy: 'registerWhenStable:30000'
      })    
    ],

  // strategi route ionic membuat halaman bisa disimpan di cache dan transisinya seperti aplikasi mobile
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
  ],

  // komponen yang pertama dimuat saat aplikasi dijalankan
  bootstrap: [AppComponent],
})
export class AppModule {}
