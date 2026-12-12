import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../models/erp.models';

export const TOKEN_KEY = 'erp_access_token';
const USER_KEY = 'erp_current_user';

interface LoginResponse {
  accessToken: string;
  user: User;
}

interface ChangePasswordResponse {
  message: string;
  user: User;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);

  readonly currentUser = signal<User | null>(this.readStoredUser());
  readonly isLoggedIn = computed(
    () => this.currentUser() !== null && localStorage.getItem(TOKEN_KEY) !== null,
  );
  readonly currentRole = computed(() => this.currentUser()?.role ?? null);
  readonly mustChangePassword = computed(() => Boolean(this.currentUser()?.mustChangePassword));

  private readStoredUser(): User | null {
    const token = localStorage.getItem(TOKEN_KEY);
    const raw = localStorage.getItem(USER_KEY);
    if (!token || !raw) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<User> | null;
      if (
        parsed &&
        typeof parsed.username === 'string' &&
        typeof parsed.role === 'string' &&
        parsed.status === 'Active'
      ) {
        return parsed as User;
      }
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return null;
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      return null;
    }
  }

  login(username: string, password: string): Observable<{ success: boolean; message?: string }> {
    const trimmedUser = username.trim();

    return this.http
      .post<LoginResponse>(`${environment.apiUrl}/auth/login`, {
        username: trimmedUser,
        password,
      })
      .pipe(
        map((res) => {
          if (!res?.accessToken || !res?.user) {
            return { success: false, message: 'استجابة غير صالحة من خادم المصادقة.' };
          }
          if (res.user.status !== 'Active') {
            return { success: false, message: 'هذا الحساب موقوف حالياً، راجع مدير النظام' };
          }
          this.persistSession(res.accessToken, res.user);
          return { success: true };
        }),
        catchError((err: HttpErrorResponse) => {
          const serverMsg =
            typeof err.error?.message === 'string'
              ? err.error.message
              : Array.isArray(err.error?.message)
                ? err.error.message.join(' | ')
                : null;

          if (err.status === 0) {
            return of({
              success: false,
              message: 'تعذر الاتصال بخادم الباك اند (NestJS API). تأكد من تشغيله على المنفذ 3000.',
            });
          }

          return of({
            success: false,
            message: serverMsg || 'اسم المستخدم أو كلمة المرور غير صحيحة.',
          });
        }),
      );
  }

  changePassword(
    currentPassword: string,
    newPassword: string,
  ): Observable<{ success: boolean; message?: string }> {
    return this.http
      .post<ChangePasswordResponse>(`${environment.apiUrl}/auth/change-password`, {
        currentPassword,
        newPassword,
      })
      .pipe(
        map((res) => {
          if (res?.user) {
            const token = localStorage.getItem(TOKEN_KEY);
            if (token) {
              this.persistSession(token, res.user);
            }
          }
          return { success: true, message: res?.message || 'تم تغيير كلمة المرور بنجاح.' };
        }),
        catchError((err: HttpErrorResponse) => {
          const serverMsg =
            typeof err.error?.message === 'string'
              ? err.error.message
              : Array.isArray(err.error?.message)
                ? err.error.message.join(' | ')
                : null;
          return of({
            success: false,
            message: serverMsg || 'تعذر تغيير كلمة المرور. تحقق من كلمة المرور الحالية.',
          });
        }),
      );
  }

  private persistSession(accessToken: string, user: User): void {
    const safeUser: User = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      email: user.email,
      phone: user.phone,
      status: user.status,
      mustChangePassword: Boolean(user.mustChangePassword),
    };
    localStorage.setItem(TOKEN_KEY, accessToken);
    localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    this.currentUser.set(safeUser);
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
  }
}
