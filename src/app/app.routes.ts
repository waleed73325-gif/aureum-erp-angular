import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { moduleRoleGuard } from './core/guards/role.guard';

export const routes: Routes = [
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout').then((m) => m.MainLayout),
    children: [
      {
        path: '',
        redirectTo: 'dashboard',
        pathMatch: 'full',
      },
      {
        path: 'dashboard',
        canActivate: [moduleRoleGuard('dashboard', 'لوحة التحكم')],
        loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'customers',
        canActivate: [moduleRoleGuard('customers', 'إدارة العملاء')],
        loadComponent: () =>
          import('./features/customers/pages/customer-list').then((m) => m.CustomerList),
      },
      {
        path: 'suppliers',
        canActivate: [moduleRoleGuard('suppliers', 'إدارة الموردين')],
        loadComponent: () =>
          import('./features/suppliers/pages/supplier-list').then((m) => m.SupplierList),
      },
      {
        path: 'inventory',
        canActivate: [moduleRoleGuard('inventory', 'المنتجات والمخزون')],
        loadComponent: () =>
          import('./features/inventory/pages/inventory-list').then((m) => m.InventoryList),
      },
      {
        path: 'invoices',
        canActivate: [moduleRoleGuard('invoices', 'فواتير المبيعات')],
        loadComponent: () =>
          import('./features/invoices/pages/invoice-list').then((m) => m.InvoiceList),
      },
      {
        path: 'purchases',
        canActivate: [moduleRoleGuard('purchases', 'أوامر وفواتير الشراء')],
        loadComponent: () =>
          import('./features/purchases/pages/purchase-list').then((m) => m.PurchaseList),
      },
      {
        path: 'finance',
        canActivate: [moduleRoleGuard('finance', 'الخزينة والمصروفات')],
        loadComponent: () =>
          import('./features/finance/pages/finance-list').then((m) => m.FinanceList),
      },
      {
        path: 'employees',
        canActivate: [moduleRoleGuard('employees', 'الموظفون والرواتب')],
        loadComponent: () =>
          import('./features/employees/pages/employee-list').then((m) => m.EmployeeList),
      },
      {
        path: 'reports',
        canActivate: [moduleRoleGuard('reports', 'التقارير التحليلية')],
        loadComponent: () =>
          import('./features/reports/pages/reports-page').then((m) => m.ReportsPage),
      },
      {
        path: 'settings',
        canActivate: [moduleRoleGuard('settings', 'الإعدادات والمستخدمون')],
        loadComponent: () =>
          import('./features/settings/pages/settings-page').then((m) => m.SettingsPage),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
