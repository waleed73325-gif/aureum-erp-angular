import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, catchError, map, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { User } from '../models/erp.models';

const TOKEN_KEY = 'demo_token';
const USER_KEY = 'erp_current_user';

const FALLBACK_USERS: User[] = [
  {
    id: '1',
    username: 'admin',
    fullName: 'وليد الشرعبي',
    role: 'مدير النظام',
    email: 'admin@aureum-erp.com',
    phone: '770000001',
    status: 'Active',
  },
  {
    id: '2',
    username: 'accountant',
    fullName: 'خالد المنصور',
    role: 'محاسب مالي',
    email: 'finance@aureum-erp.com',
    phone: '770000015',
    status: 'Active',
  },
  {
    id: '3',
    username: 'sales',
    fullName: 'سارة العتيبي',
    role: 'مسؤول مبيعات',
    email: 'sales@aureum-erp.com',
    phone: '770000022',
    status: 'Active',
  },
  {
    id: '4',
    username: 'warehouse',
    fullName: 'ياسر القحطاني',
    role: 'أمين مخزن',
    email: 'warehouse@aureum-erp.com',
    phone: '770000039',
    status: 'Active',
  },
];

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

  private readStoredUser(): User | null {
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) {
      localStorage.removeItem(TOKEN_KEY);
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

    return this.http.get<User[]>(`${environment.apiUrl}/users`).pipe(
      map((users) => {
        const matched = users.find(
          (u) => u.username.toLowerCase() === trimmedUser.toLowerCase() && u.password === password,
        );

        if (!matched) {
          return { success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' };
        }

        if (matched.status !== 'Active') {
          return { success: false, message: 'هذا الحساب موقوف حالياً، راجع مدير النظام' };
        }

        this.persistSession(matched);
        return { success: true };
      }),
      catchError(() => {
        if (!environment.production) {
          const offlineMatch = FALLBACK_USERS.find(
            (u) => u.username.toLowerCase() === trimmedUser.toLowerCase() && password === '123456',
          );
          if (offlineMatch) {
            this.persistSession(offlineMatch);
            return of({ success: true });
          }
        }
        return of({
          success: false,
          message: environment.production
            ? 'تعذر الاتصال بخادم المصادقة. تأكد من تشغيل الخادم.'
            : 'تعذر التحقق من الحساب. تأكد من صحة البيانات أو تشغيل npm run api',
        });
      }),
    );
  }

  private persistSession(user: User): void {
    const safeUser: User = {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      role: user.role,
      email: user.email,
      phone: user.phone,
      status: user.status,
    };
    localStorage.setItem(TOKEN_KEY, `erp-jwt-${user.id || '1'}`);
    localStorage.setItem(USER_KEY, JSON.stringify(safeUser));
    this.currentUser.set(safeUser);
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this.currentUser.set(null);
  }
}
