import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { AuthService } from './core/services/auth.service';
import { PermissionService } from './core/services/permission.service';
import { DialogService } from './shared/services/dialog.service';
import { ToastService } from './shared/services/toast.service';

describe('Aureum Mini ERP Core & RBAC', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient()],
    }).compileComponents();
  });

  it('should create the root ERP application', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should open and resolve center-screen Confirm ShowDialog cleanly', async () => {
    const dialogService = TestBed.inject(DialogService);
    const promise = dialogService.confirm({
      title: 'اختبار الحوار',
      message: 'رسالة تأكيد تجريبية',
    });

    expect(dialogService.activeDialog()?.title).toBe('اختبار الحوار');
    dialogService.close(true);

    const result = await promise;
    expect(result).toBe(true);
    expect(dialogService.activeDialog()).toBeNull();
  });

  it('should enqueue and dismiss toast notifications', () => {
    const toastService = TestBed.inject(ToastService);
    toastService.success('تم الحفظ بنجاح');
    expect(toastService.toasts().length).toBe(1);

    const id = toastService.toasts()[0].id;
    toastService.dismiss(id);
    expect(toastService.toasts().length).toBe(0);
  });

  it('should enforce strict RBAC segregation of duties across all 4 ERP roles', () => {
    const auth = TestBed.inject(AuthService);
    const perms = TestBed.inject(PermissionService);

    // 1. System Admin: Full access
    auth.currentUser.set({
      id: '1',
      username: 'admin',
      fullName: 'وليد الشرعبي',
      role: 'مدير النظام',
      email: 'admin@aureum-erp.com',
      phone: '770000001',
      status: 'Active',
    });
    expect(perms.canAccessModule('settings')).toBe(true);
    expect(perms.can('customers.delete')).toBe(true);
    expect(perms.can('inventory.viewCost')).toBe(true);

    // 2. Financial Accountant: Finance & collection, no settings, no HR/Customer writes or deletes
    auth.currentUser.set({
      id: '2',
      username: 'accountant',
      fullName: 'خالد المنصور',
      role: 'محاسب مالي',
      email: 'finance@aureum-erp.com',
      phone: '770000015',
      status: 'Active',
    });
    expect(perms.canAccessModule('finance')).toBe(true);
    expect(perms.canAccessModule('settings')).toBe(false);
    expect(perms.can('invoices.collect')).toBe(true);
    expect(perms.can('employees.paySalary')).toBe(true);
    expect(perms.can('employees.write')).toBe(false);
    expect(perms.can('customers.write')).toBe(false);
    expect(perms.can('finance.delete')).toBe(false);

    // 3. Sales Rep: Customers & Invoice issuance, stock inquiry WITHOUT cost price, no Finance/HR/Suppliers
    auth.currentUser.set({
      id: '3',
      username: 'sales',
      fullName: 'سارة العتيبي',
      role: 'مسؤول مبيعات',
      email: 'sales@aureum-erp.com',
      phone: '770000022',
      status: 'Active',
    });
    expect(perms.canAccessModule('customers')).toBe(true);
    expect(perms.canAccessModule('invoices')).toBe(true);
    expect(perms.canAccessModule('inventory')).toBe(true);
    expect(perms.canAccessModule('finance')).toBe(false);
    expect(perms.canAccessModule('employees')).toBe(false);
    expect(perms.canAccessModule('suppliers')).toBe(false);
    expect(perms.canAccessModule('settings')).toBe(false);
    expect(perms.can('inventory.viewCost')).toBe(false);
    expect(perms.can('inventory.write')).toBe(false);
    expect(perms.can('customers.delete')).toBe(false);

    // 4. Warehouse Keeper: Inventory, Suppliers & Purchases, NO Sales/Customers/Finance/HR/Settings
    auth.currentUser.set({
      id: '4',
      username: 'warehouse',
      fullName: 'ياسر القحطاني',
      role: 'أمين مخزن',
      email: 'warehouse@aureum-erp.com',
      phone: '770000039',
      status: 'Active',
    });
    expect(perms.canAccessModule('inventory')).toBe(true);
    expect(perms.canAccessModule('suppliers')).toBe(true);
    expect(perms.canAccessModule('purchases')).toBe(true);
    expect(perms.canAccessModule('customers')).toBe(false);
    expect(perms.canAccessModule('invoices')).toBe(false);
    expect(perms.canAccessModule('finance')).toBe(false);
    expect(perms.can('inventory.write')).toBe(true);
    expect(perms.can('purchases.receive')).toBe(true);
    expect(perms.can('inventory.delete')).toBe(false);
  });
});
