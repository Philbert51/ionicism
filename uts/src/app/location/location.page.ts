import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import * as L from 'leaflet';
import { LocationService } from '../location-service';
import { interval, Subscription } from 'rxjs';
import { AccountService } from '../account-service';
import { Router } from '@angular/router';
import {ProductService} from "../product-service";

@Component({
  selector: 'app-location',
  templateUrl: './location.page.html',
  styleUrls: ['./location.page.scss'],
  standalone: false,
})
export class LocationPage implements OnInit {
  // Koordinat default jika API kosong/gagal
  defaultLat: number = -7.2575;
  defaultLon: number = 112.7521;

  markerIcon: any = "";
  map: any;
  locations: any[] = [];
  markers: any[] = [];

  selectedLocation: any;

  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined;
  offlineModeIntervalCheck: number = 5000; // ms

  isFirstLoading: boolean = true; // indikator untuk menampilkan loading pertama kali, dihapus setelah data produk berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data produk, dihapus setelah data produk berhasil dimuat

  constructor(private cdr: ChangeDetectorRef, private locservice: LocationService, private accountService: AccountService, private router: Router, private productService: ProductService ) { }

  ngOnInit() {
    // kalau belum login, arahkan ke halaman login
    // peringatan: fungsi tetap berjalan sampai akhir karena tidak ada return setelah navigate
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }

    // Pindah ke ionViewDidEnter saja
    // this.getAllLocations()

    this.markerIcon = L.icon({
      iconUrl: 'https://toppng.com/uploads/preview/in-location-map-icon-navigation-symbol-ma-google-maps-marker-blue-11562916561qaf3tyejum.png', iconSize: [50, 50],
      iconAnchor: [25, 50],
    });
  }

  ionViewWillLeave() {
    // deletes timer so no leak ghghghg
    this.timerSubscription?.unsubscribe();
  }

  ionViewWillEnter() {
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
    
    this.isLoading = true;
    this.cdr.detectChanges();
    // cek koneksi dulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        this.offlineMode = false;
        this.getAllLocations();
        this.cdr.detectChanges();
      },
      (error) => {
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    this.startTimer();
  }

  startTimer() {
    this.timerSubscription?.unsubscribe(); // unsubscribe dulu kalau ada timer sebelumnya

    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // Jika sebelumnya offline, dan sekarang online, refresh data dashboard
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getAllLocations();
            this.cdr.detectChanges(); // buat ulang <div id="map"> di DOM dulu
          }
        },
        (error) => {
          // Jika sebelumnya online, dan sekarang offline, set offlineMode ke true
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  ionViewDidEnter() {
    // Refresh, dapatkan data terbaru in case data berubah
    // this.getAllLocations()
    // kupindah ke will enter -bennett
  }

  getAllLocations() {
    this.isLoading = true;
    this.cdr.detectChanges();

    this.locservice.getAllLocations().subscribe(
      (data) => {
        this.locations = data;
        // Jika map blm terisi -> initialize map
        if (!this.map) {
          this.initializeMap();
        }
        else {
          this.updateMarkers();
        }
        this.isLoading = false;
        this.isFirstLoading = false;
        this.cdr.detectChanges();
      }
    );
  }

  initializeMap() {
    if (this.locations.length > 0) {
      // ambil cabang pertama sbg titik tengah map
      this.map = L.map('map').setView([this.locations[0].latitude, this.locations[0].longitude], 13);
    }
    else {
      // pakai default lat dan long sbg titik tengah
      this.map = L.map('map').setView([this.defaultLat, this.defaultLon], 13);
    }
    const googleStreets = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
      { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'] }
    );
    googleStreets.addTo(this.map);
    this.updateMarkers();
  }

  updateMarkers() {
    for (let i = 0; i < this.markers.length; i++) {
      this.markers[i].remove();
    }
    this.markers = [];

    for (let i = 0; i < this.locations.length; i++) {
      var marker = L.marker([this.locations[i].latitude, this.locations[i].longitude], { icon: this.markerIcon })

    // Click listener untuk marker
      marker.on('click', () => {
        if (!this.offlineMode){
          this.selectedLocation = this.locations[i];
          this.cdr.detectChanges();
        }
      });
    // Alternatif cara menggunakan .bindPopup()
      // marker.bindPopup(`
      //   <h3>${ this.locations[i].name }</h3>
      //   <p><b>Alamat:</b> ${ this.locations[i].address }</p>
      //   <p><b>Jam Operasional:</b> ${ this.locations[i].open_time.slice(0, 5) } - ${ this.locations[i].close_time.slice(0, 5) }</p>
      // `);

      marker.addTo(this.map);
      this.markers.push(marker);
    }
  }
}
