import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../../shared/services/toast.service';

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      if (error.status === 0) {
        toast.error(
          'تعذر الاتصال بخادم البيانات (db.json)',
          'تأكد من تشغيل الأمر: npm run api على المنفذ 3000',
        );
      } else if (error.status >= 500) {
        toast.error('خطأ في الخادم', 'حدث خطأ غير متوقع أثناء معالجة الطلب.');
      }
      return throwError(() => error);
    }),
  );
};
