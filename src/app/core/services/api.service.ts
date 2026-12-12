import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getList<T>(resource: string): Observable<T[]> {
    return this.http.get<T[]>(`${this.baseUrl}/${resource}`);
  }

  getSingleton<T>(resource: string): Observable<T> {
    return this.http.get<T>(`${this.baseUrl}/${resource}`);
  }

  post<T>(resource: string, payload: T): Observable<T> {
    return this.http.post<T>(`${this.baseUrl}/${resource}`, payload);
  }

  postAction<TRes, TReq = unknown>(path: string, payload: TReq): Observable<TRes> {
    return this.http.post<TRes>(`${this.baseUrl}/${path}`, payload);
  }

  patch<T>(resource: string, id: string, payload: Partial<T>): Observable<T> {
    return this.http.patch<T>(`${this.baseUrl}/${resource}/${id}`, payload);
  }

  patchAction<TRes, TReq = unknown>(path: string, payload: TReq): Observable<TRes> {
    return this.http.patch<TRes>(`${this.baseUrl}/${path}`, payload);
  }

  putSingleton<T>(resource: string, payload: T): Observable<T> {
    return this.http.put<T>(`${this.baseUrl}/${resource}`, payload);
  }

  delete(resource: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${resource}/${id}`);
  }
}
