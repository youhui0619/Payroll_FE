import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth.service';

@Injectable()
export class RoleApiService {
  constructor(private http: HttpClient, private authService: AuthService) {}

  private getHeaders(): HttpHeaders {
    const token = this.authService.getAuthToken();
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });

    if (token) {
      headers = headers.set('Authorization', `Bearer ${token}`);
    }

    return headers;
  }

  getPermissions(): Observable<any> {
    return this.http.get(environment.apiURL + '/permissions/', {
      headers: this.getHeaders(),
    });
  }
  
  getRoles(searchTerms: any): Observable<any> {
    const params: any = Object.fromEntries(
      Object.entries(searchTerms || {}).filter(
        ([key, value]) =>
          value !== '' && value !== null && value !== undefined
      ));

    return this.http.get(environment.apiURL + '/roles', {
      headers: this.getHeaders(),
      params,
    });
  }

  createRole(data: any): Observable<any> {
    return this.http.post(environment.apiURL + '/roles/', data, {
      headers: this.getHeaders(),
    });
  }
  
  getRole(id: any): Observable<any> {
    return this.http.get(environment.apiURL + '/roles/'+ id, {
      headers: this.getHeaders(),
    });
  }
  
  updateRole(data: any, id: any): Observable<any> {
    return this.http.patch(environment.apiURL + '/roles/'+id, data, {
      headers: this.getHeaders(),
    });
  }
  deleteRole(id: any): Observable<any> {
    return this.http.delete(environment.apiURL + '/roles/'+id, {
      headers: this.getHeaders(),
    });
  }
  updateRoleStatus(id: any): Observable<any> {
    return this.http.post(environment.apiURL + '/roles/'+id+'/deactivate', null, {
      headers: this.getHeaders(),
    });
  }
  
  putRolePermission(data: any, id: any): Observable<any> {
    return this.http.put(environment.apiURL + '/roles/'+id+"/permissions", data,  {
      headers: this.getHeaders(),
    });
  }
  
}
