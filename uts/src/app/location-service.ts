import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

@Service()
export class LocationService {
    private http = inject(HttpClient);

    getAllLocations():Observable<any> {
        return this.http.get("http://70.153.25.84/simobile/get_location.php");
    }
}
