import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import * as L from 'leaflet';
import { LocationService } from '../location-service';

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

  constructor(private cdr: ChangeDetectorRef, private locservice: LocationService) { }

  ngOnInit() {
    // Pindah ke ionViewDidEnter saja
    // this.getAllLocations()

    this.markerIcon = L.icon({
      iconUrl: 'https://toppng.com/uploads/preview/in-location-map-icon-navigation-symbol-ma-google-maps-marker-blue-11562916561qaf3tyejum.png', iconSize: [50, 50],
      iconAnchor: [25, 50],
    });

  }

  ionViewDidEnter() {
    // Refresh, dapatkan data terbaru in case data berubah
    this.getAllLocations()
  }

  getAllLocations() {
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
        this.cdr.markForCheck()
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
      'http://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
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
        this.selectedLocation = this.locations[i];
        this.cdr.detectChanges();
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
