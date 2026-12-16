import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import * as L from 'leaflet';
import { LocationService } from '../location-service';
import { interval, Subscription } from 'rxjs';
import { AccountService } from '../account-service';
import { Router } from '@angular/router';
import {ProductService} from "../product-service";

// halaman lokasi, menampilkan peta leaflet berisi marker cabang toko dan detail lokasinya
@Component({
  selector: 'app-location',
  templateUrl: './location.page.html',
  styleUrls: ['./location.page.scss'],
  standalone: false,
})
export class LocationPage implements OnInit {
  // koordinat default jika data lokasi dari API kosong atau gagal dimuat
  defaultLat: number = -7.2575;
  defaultLon: number = 112.7521;

  markerIcon: any = ""; // konfigurasi ikon kustom untuk marker pada peta leaflet
  map: any; // instance peta leaflet yang ditampilkan di elemen #map
  locations: any[] = []; // daftar data lokasi cabang yang diambil dari server
  markers: any[] = []; // daftar instance marker leaflet yang sedang tampil di peta

  selectedLocation: any; // data lokasi cabang yang dipilih ketika pengguna mengklik marker

  offlineMode: boolean = false; // true kalau sedang offline
  timerSubscription: Subscription | undefined; // langganan timer rxjs untuk mengecek status koneksi secara berkala
  offlineModeIntervalCheck: number = 5000; // jeda waktu pengecekan koneksi otomatis dalam milidetik (5 detik)

  isFirstLoading: boolean = true; // indikator untuk menandai pemuatan pertama kali, menjadi false setelah data lokasi berhasil dimuat
  isLoading: boolean = false; // indikator untuk menampilkan loading saat memuat data lokasi dari server

  // angular menyuntikkan change detector, location service, account service, router, dan product service
  constructor(private cdr: ChangeDetectorRef, private locservice: LocationService, private accountService: AccountService, private router: Router, private productService: ProductService ) { }

  // jalan sekali saat halaman dibuat, cek status login dan siapkan ikon marker peta
  ngOnInit() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }

    // Pindah ke ionViewDidEnter saja
    // this.getAllLocations()

    // buat objek ikon marker kustom untuk digunakan pada setiap pin peta leaflet
    this.markerIcon = L.icon({
      iconUrl: 'https://toppng.com/uploads/preview/in-location-map-icon-navigation-symbol-ma-google-maps-marker-blue-11562916561qaf3tyejum.png', iconSize: [50, 50],
      iconAnchor: [25, 50],
    });
  }

  // jalan sebelum halaman ditinggalkan, hentikan timer pemantau koneksi agar tidak terjadi kebocoran memori
  ionViewWillLeave() {
    // hentikan timer pemantau koneksi
    this.timerSubscription?.unsubscribe();
  }

  // jalan setiap kali halaman lokasi akan ditampilkan, cek status login dan koneksi lalu muat data lokasi
  ionViewWillEnter() {
    // kalau belum login, arahkan ke halaman login dan hentikan eksekusi
    if (!this.accountService.isLogin) {
      this.router.navigate(['/login']);
      return;
    }
    
    // aktifkan indikator loading sebelum mengecek koneksi
    this.isLoading = true;
    this.cdr.detectChanges();
    // cek koneksi ke server terlebih dahulu
    this.productService.cekKoneksi().subscribe(
      (response) => {
        // koneksi tersedia, matikan mode offline lalu ambil seluruh data lokasi
        this.offlineMode = false;
        this.getAllLocations();
        this.cdr.detectChanges();
      },
      (error) => {
        // koneksi gagal, aktifkan mode offline lalu perbarui tampilan
        this.offlineMode = true;
        this.cdr.detectChanges();
      }
    );
    // mulai pengecekan koneksi secara berkala
    this.startTimer();
  }

  // memulai timer berkala untuk memantau perubahan status koneksi online dan offline
  startTimer() {
    this.timerSubscription?.unsubscribe(); // hentikan timer sebelumnya jika ada agar tidak menumpuk

    // jalankan pengecekan koneksi setiap interval offlineModeIntervalCheck
    this.timerSubscription = interval(this.offlineModeIntervalCheck).subscribe(() => {
      this.productService.cekKoneksi().subscribe(
        (response) => {
          // jika sebelumnya offline dan sekarang online, matikan mode offline lalu muat ulang data lokasi
          if (this.offlineMode) {
            this.offlineMode = false;
            this.getAllLocations();
            this.cdr.detectChanges(); // buat ulang <div id="map"> di DOM dulu
          }
        },
        (error) => {
          // jika sebelumnya online dan sekarang offline, aktifkan mode offline lalu perbarui tampilan
          if (!this.offlineMode) {
            this.offlineMode = true;
            this.cdr.detectChanges();
          }
        }
      );
    });
  }

  // jalan setelah halaman lokasi tampil, saat ini kosong karena pemuatan data lokasi dipindahkan ke ionViewWillEnter
  ionViewDidEnter() {
    // Refresh, dapatkan data terbaru in case data berubah
    // this.getAllLocations()
    // kupindah ke will enter -bennett
  }

  // mengambil seluruh data lokasi cabang dari server lalu menginisialisasi peta atau memperbarui marker
  getAllLocations() {
    // aktifkan indikator loading sebelum memanggil API lokasi
    this.isLoading = true;
    this.cdr.detectChanges();

    this.locservice.getAllLocations().subscribe(
      (data) => {
        // simpan daftar lokasi yang diterima dari server
        this.locations = data;
        // jika peta belum dibuat, inisialisasi peta baru; jika sudah ada, cukup perbarui markernya
        if (!this.map) {
          this.initializeMap();
        }
        else {
          this.updateMarkers();
        }
        // matikan indikator loading dan tandai pemuatan pertama selesai
        this.isLoading = false;
        this.isFirstLoading = false;
        this.cdr.detectChanges();
      }
    );
  }

  // membuat instance peta leaflet pada elemen #map, menambahkan layer peta, lalu menampilkan marker
  initializeMap() {
    if (this.locations.length > 0) {
      // ambil lokasi cabang pertama sebagai titik tengah peta
      this.map = L.map('map').setView([this.locations[0].latitude, this.locations[0].longitude], 13);
    }
    else {
      // pakai koordinat default sebagai titik tengah peta jika data lokasi kosong
      this.map = L.map('map').setView([this.defaultLat, this.defaultLon], 13);
    }
    // tambahkan layer tile peta jalan dari google maps ke peta leaflet
    const googleStreets = L.tileLayer(
      'https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
      { maxZoom: 20, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'] }
    );
    googleStreets.addTo(this.map);
    // tampilkan seluruh marker lokasi di atas peta
    this.updateMarkers();
  }

  // menghapus semua marker lama di peta lalu membuat ulang marker sesuai daftar lokasi terbaru
  updateMarkers() {
    // hapus seluruh marker yang sebelumnya menempel di peta dan kosongkan daftarnya
    for (let i = 0; i < this.markers.length; i++) {
      this.markers[i].remove();
    }
    this.markers = [];

    // buat marker baru untuk setiap lokasi cabang dan pasang listener kliknya
    for (let i = 0; i < this.locations.length; i++) {
      var marker = L.marker([this.locations[i].latitude, this.locations[i].longitude], { icon: this.markerIcon })

    // pasang event klik pada marker untuk memilih lokasi dan menampilkan detailnya saat online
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

      // tempelkan marker ke peta dan simpan referensinya di array markers
      marker.addTo(this.map);
      this.markers.push(marker);
    }
  }
}
