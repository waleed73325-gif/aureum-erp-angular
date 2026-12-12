import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../core/services/auth.service';
import { ErpStoreService } from '../core/services/erp-store.service';
import { PermissionService } from '../core/services/permission.service';
import { DialogService } from '../shared/services/dialog.service';
import { ToastService } from '../shared/services/toast.service';
import { ModalDialog } from '../shared/components/modal-dialog/modal-dialog';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ReactiveFormsModule, ModalDialog],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout implements OnInit {
  readonly authService = inject(AuthService);
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly sidebarCollapsed = signal<boolean>(false);
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly alertsModalOpen = signal<boolean>(false);
  readonly profileModalOpen = signal<boolean>(false);
  readonly passwordModalOpen = signal<boolean>(false);
  readonly isChangingPassword = signal<boolean>(false);
  readonly passwordError = signal<string>('');

  readonly passwordForm = this.fb.nonNullable.group({
    currentPassword: ['', Validators.required],
    newPassword: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
  });

  readonly todayFormatted = new Intl.DateTimeFormat('ar-SA', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  readonly totalAlertsCount = computed(() => {
    const stockCount = this.perms.canAccessModule('inventory')
      ? this.store.lowStockProducts().length
      : 0;
    const invCount = this.perms.canAccessModule('invoices')
      ? this.store.pendingInvoices().length
      : 0;
    return stockCount + invCount;
  });

  readonly userInitials = computed(() => {
    const name = this.authService.currentUser()?.fullName || 'م';
    return name
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0])
      .join('');
  });

  ngOnInit(): void {
    if (this.authService.mustChangePassword()) {
      this.openChangePasswordDialog();
      return;
    }
    this.store.loadAll();
  }

  openChangePasswordDialog(): void {
    this.profileModalOpen.set(false);
    this.passwordError.set('');
    this.passwordForm.reset({
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
    this.passwordModalOpen.set(true);
  }

  closePasswordModalIfAllowed(): void {
    if (this.authService.mustChangePassword()) {
      return;
    }
    this.passwordModalOpen.set(false);
  }

  submitPasswordChange(): void {
    if (this.isChangingPassword()) return;
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      this.passwordError.set('يرجى إدخال كلمة المرور الحالية وكلمة مرور جديدة (8 أحرف على الأقل).');
      return;
    }

    const { currentPassword, newPassword, confirmPassword } = this.passwordForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.passwordError.set('تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.');
      return;
    }

    this.passwordError.set('');
    this.isChangingPassword.set(true);

    this.authService
      .changePassword(currentPassword, newPassword)
      .pipe(finalize(() => this.isChangingPassword.set(false)))
      .subscribe({
        next: (res) => {
          if (!res.success) {
            this.passwordError.set(res.message || 'تعذر تغيير كلمة المرور.');
            return;
          }
          this.passwordModalOpen.set(false);
          this.toast.success('تم تحديث كلمة المرور بنجاح', 'حسابك محمي الآن بكلمة مرورك الجديدة.');
          this.store.loadAll(true);
        },
      });
  }

  toggleSidebar(): void {
    this.sidebarCollapsed.update((v) => !v);
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((v) => !v);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  refreshData(): void {
    if (this.authService.mustChangePassword()) {
      this.openChangePasswordDialog();
      return;
    }
    this.store.loadAll(true);
    this.toast.info('تم تحديث البيانات', 'تمت مزامنة كافة السجلات من قاعدة البيانات بنجاح.');
  }

  navigateToFromAlert(route: string): void {
    this.alertsModalOpen.set(false);
    this.router.navigate([route]);
  }

  async confirmLogout(): Promise<void> {
    const confirmed = await this.dialog.confirm({
      title: 'تأكيد تسجيل الخروج',
      message: 'هل أنت متأكد من رغبتك في إنهاء الجلسة الحالية وتسجيل الخروج من النظام؟',
      confirmText: 'تسجيل الخروج',
      cancelText: 'البقاء في النظام',
      variant: 'warning',
    });

    if (confirmed) {
      this.store.reset();
      this.authService.logout();
      this.toast.info('تم تسجيل الخروج بنجاح');
      this.router.navigate(['/login']);
    }
  }
}
