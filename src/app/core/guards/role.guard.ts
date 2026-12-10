import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { ErpModuleKey, PermissionService } from '../services/permission.service';
import { DialogService } from '../../shared/services/dialog.service';

export function moduleRoleGuard(moduleKey: ErpModuleKey, moduleArabicName: string): CanActivateFn {
  return () => {
    const auth = inject(AuthService);
    const perms = inject(PermissionService);
    const router = inject(Router);
    const dialog = inject(DialogService);

    if (!auth.isLoggedIn()) {
      return router.createUrlTree(['/login']);
    }

    if (perms.canAccessModule(moduleKey)) {
      return true;
    }

    const roleName = auth.currentRole() || 'مستخدم';
    dialog.alert(
      'منطقة مقيدة الصلاحية',
      `عذراً، حسابك الحالي بصلاحية (${roleName}) غير مخوّل للدخول إلى قسم "${moduleArabicName}" وفق سياسة فصل المهام في النظام.`,
      'warning',
    );

    return router.createUrlTree(['/dashboard']);
  };
}
