import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';

@Injectable()
export class CommissionApiService {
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

  getAllCommissionRecords(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/commission/records', {
      headers: this.getHeaders(),
      params,
    });
  }

  getAllCommissionRecordsPending(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/commission/records/pending', {
      headers: this.getHeaders(),
      params,
    });
  }

  createCommissionRecord(data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/commission/records', data, {
      headers: this.getHeaders(),
    });
  }

  getCommissionRecord(id: any): Observable<any> {
    return this.http.get(environment.apiURL + '/commission/records/'+id, {
      headers: this.getHeaders(),
    });
  }
  
  updateCommissionRecord(id: any, data: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/commission/records/'+id, data, {
      headers: this.getHeaders(),
    });
  }

  updateCommissionRecordStatus(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/commission/records/'+id+'/deactivate', null, {
      headers: this.getHeaders(),
    });
  }
  
  commissionDecision(id: any, data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/commission/records/'+id+'/decision', data, {
      headers: this.getHeaders()
    });
  }
  
}
