import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';

@Injectable()
export class UserApiService {
  constructor(private http: HttpClient, private authService: AuthService) {}

  private getHeaders(): HttpHeaders {
    const token = this.authService.getAuthToken();
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }
  
  getUsers(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/users', {
      headers: this.getHeaders(),
      params,
    });
  }

  createUser(data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/users/', data, {
      headers: this.getHeaders(),
    });
  }
  
  getUser(id: any): Observable<any> {
    return this.http.get(environment.apiURL + '/users/'+ id, {
      headers: this.getHeaders(),
    });
  }
  
  updateUser(data: any, id: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/users/'+id, data, {
      headers: this.getHeaders(),
    });
  }

  updateUserRoles(data: any, id: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/users/' + id + '/roles', data, {
      headers: this.getHeaders(),
    });
  }

  updateUserStatus(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/users/'+id+'/deactivate', null, {
      headers: this.getHeaders(),
    });
  }
}
