import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';
import { getEmployee } from '../../data/workforce/employees.data';

@Injectable()
export class OvertimeApiService {
  constructor(private http: HttpClient, private authService: AuthService) {}

  private getHeaders(): HttpHeaders {
    const token = this.authService.getAuthToken();
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  getAllOvertime(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
    ));
    return this.http.get(environment.apiURL + '/overtime/', {
      headers: this.getHeaders(),
      params
    });
  }

  getOvertime(id: any): Observable<any> {
    return this.http.get(environment.apiURL + '/overtime/'+id, {
      headers: this.getHeaders()
    });
  }

  getMyOvertime(): Observable<any> {
    return this.http.get(environment.apiURL + '/leave/me/applications/', {
      headers: this.getHeaders()
    });
  }

  
  createOvertime(data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/overtime/', data, {
      headers: this.getHeaders()
    });
  }

  updateOvertime(id: any, data: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/overtime/'+id, data,  {
      headers: this.getHeaders()
    });
  }
  overtimeSubmit(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/overtime/'+id+'/submit', null, {
      headers: this.getHeaders()
    });
  }

  overtimeDecision(id: any, data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/overtime/'+id+'/decision', data, {
      headers: this.getHeaders()
    });
  }
  
  overtimeCancel(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/overtime/'+id+'/cancel', null,  {
      headers: this.getHeaders()
    });
  }

  getAllPendingOvertime(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
    ));
    return this.http.get(environment.apiURL + '/overtime/pending/', {
      headers: this.getHeaders(),
      params
    });
  }

}
