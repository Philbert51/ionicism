import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

// satu instance dipakai bersama oleh seluruh aplikasi untuk mengambil data lokasi toko dari backend PHP API
@Service()
export class LocationService {
    // instance HttpClient untuk melakukan request HTTP ke server
    private http = inject(HttpClient);

    // mengambil seluruh daftar lokasi dari server melalui get_location.php
    getAllLocations():Observable<any> {
        return this.http.get("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_location.php");
    }
}
