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

  // modul yang dibutuhkan: browser, ionic, dan routing aplikasi
  imports: [BrowserModule, IonicModule.forRoot(), AppRoutingModule, 
      ServiceWorkerModule.register('ngsw-worker.js', {
        enabled: !isDevMode(),
        // Register the ServiceWorker as soon as the application is stable
        // or after 30 seconds (whichever comes first).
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
