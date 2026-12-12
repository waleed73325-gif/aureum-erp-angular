import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../../shared/services/toast.service';
import { AuthService } from '../services/auth.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  const auth = inject(AuthService);
  const router = inject(Router);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const serverMsg =
        typeof error.error?.message === 'string'
          ? error.error.message
          : Array.isArray(error.error?.message)
            ? error.error.message.join(' | ')
            : '';

      if (error.status === 0) {
        toast.error(
          'تعذر الاتصال بخادم النظام (NestJS API)',
          'تأكد من تشغيل السيرفر الخلفي على المنفذ 3000 واتصال قاعدة بيانات MySQL',
        );
      } else if (error.status === 401 && !req.url.includes('/auth/login')) {
        auth.logout();
        void router.navigate(['/login']);
        toast.warning('انتهت جلسة الدخول', 'يرجى تسجيل الدخول مرة أخرى للمتابعة.');
      } else if (error.status === 400 || error.status === 403 || error.status === 409) {
        toast.error('تعذر تنفيذ العملية', serverMsg || 'تحقق من الصلاحيات وصحة البيانات المدخلة.');
      } else if (error.status >= 500) {
        toast.error('خطأ في الخادم', serverMsg || 'حدث خطأ غير متوقع أثناء معالجة الطلب.');
      }
      return throwError(() => error);
    }),
  );
};
