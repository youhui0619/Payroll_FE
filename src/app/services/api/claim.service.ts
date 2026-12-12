import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';

@Injectable()
export class ClaimApiService {
  constructor(private http: HttpClient, private authService: AuthService) {}

  private getHeaders(): HttpHeaders {
    const token = this.authService.getAuthToken();
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  private getFormDataHeaders(): HttpHeaders {
    const token = this.authService.getAuthToken();
    let headers = new HttpHeaders();

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  getAllClaims(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/claims', {
      headers: this.getHeaders(),
      params,
    });
  }

  getAllPendingClaims(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/claims/pending', {
      headers: this.getHeaders(),
      params,
    });
  }

  createClaim(data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/claims', data, {
      headers: this.getHeaders(),
    });
  }

  getClaim(id: any): Observable<any> {
    return this.http.get(environment.apiURL + '/claims/'+id, {
      headers: this.getHeaders(),
    });
  }
  
  updateClaim(id: any, data: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/claims/'+id, data, {
      headers: this.getHeaders(),
    });
  }

  updateClaimStatus(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/claims/'+id+'/deactivate', null, {
      headers: this.getHeaders(),
    });
  }
}
