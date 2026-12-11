import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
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
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ModalDialog],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout implements OnInit {
  readonly authService = inject(AuthService);
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);

  readonly sidebarCollapsed = signal<boolean>(false);
  readonly mobileMenuOpen = signal<boolean>(false);
  readonly alertsModalOpen = signal<boolean>(false);
  readonly profileModalOpen = signal<boolean>(false);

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
    this.store.loadAll();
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
