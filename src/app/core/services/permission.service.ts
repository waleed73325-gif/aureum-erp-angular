import { Injectable, computed, inject } from '@angular/core';
import { UserRole } from '../models/erp.models';
import { AuthService } from './auth.service';

export type ErpModuleKey =
  | 'dashboard'
  | 'customers'
  | 'invoices'
  | 'inventory'
  | 'suppliers'
  | 'purchases'
  | 'finance'
  | 'employees'
  | 'reports'
  | 'settings';

export type PermissionAction =
  | 'dashboard.viewFinancials'
  | 'dashboard.viewSales'
  | 'dashboard.viewInventory'
  | 'customers.write'
  | 'customers.openingBalance'
  | 'customers.delete'
  | 'invoices.create'
  | 'invoices.collect'
  | 'invoices.delete'
  | 'inventory.viewCost'
  | 'inventory.viewMovements'
  | 'inventory.write'
  | 'inventory.delete'
  | 'suppliers.write'
  | 'suppliers.openingBalance'
  | 'suppliers.delete'
  | 'purchases.create'
  | 'purchases.receive'
  | 'purchases.delete'
  | 'finance.write'
  | 'finance.delete'
  | 'employees.write'
  | 'employees.paySalary'
  | 'employees.delete'
  | 'reports.financial'
  | 'reports.sales'
  | 'reports.inventory'
  | 'settings.manage';

const MODULE_ACCESS_MATRIX: Record<ErpModuleKey, readonly UserRole[]> = {
  dashboard: ['مدير النظام', 'محاسب مالي', 'مسؤول مبيعات', 'أمين مخزن'],
  customers: ['مدير النظام', 'مسؤول مبيعات', 'محاسب مالي'],
  invoices: ['مدير النظام', 'مسؤول مبيعات', 'محاسب مالي'],
  inventory: ['مدير النظام', 'أمين مخزن', 'مسؤول مبيعات', 'محاسب مالي'],
  suppliers: ['مدير النظام', 'أمين مخزن', 'محاسب مالي'],
  purchases: ['مدير النظام', 'أمين مخزن', 'محاسب مالي'],
  finance: ['مدير النظام', 'محاسب مالي'],
  employees: ['مدير النظام', 'محاسب مالي'],
  reports: ['مدير النظام', 'محاسب مالي', 'مسؤول مبيعات', 'أمين مخزن'],
  settings: ['مدير النظام'],
};

const ACTION_PERMISSION_MATRIX: Record<PermissionAction, readonly UserRole[]> = {
  /* Dashboard Scoping */
  'dashboard.viewFinancials': ['مدير النظام', 'محاسب مالي'],
  'dashboard.viewSales': ['مدير النظام', 'محاسب مالي', 'مسؤول مبيعات'],
  'dashboard.viewInventory': ['مدير النظام', 'محاسب مالي', 'أمين مخزن'],

  /* Customers */
  'customers.write': ['مدير النظام', 'مسؤول مبيعات'],
  'customers.openingBalance': ['مدير النظام', 'محاسب مالي'],
  'customers.delete': ['مدير النظام'],

  /* Sales Invoices */
  'invoices.create': ['مدير النظام', 'مسؤول مبيعات'],
  'invoices.collect': ['مدير النظام', 'محاسب مالي'],
  'invoices.delete': ['مدير النظام'],

  /* Inventory & Products */
  'inventory.viewCost': ['مدير النظام', 'محاسب مالي', 'أمين مخزن'],
  'inventory.viewMovements': ['مدير النظام', 'محاسب مالي', 'أمين مخزن'],
  'inventory.write': ['مدير النظام', 'أمين مخزن'],
  'inventory.delete': ['مدير النظام'],

  /* Suppliers */
  'suppliers.write': ['مدير النظام', 'أمين مخزن'],
  'suppliers.openingBalance': ['مدير النظام', 'محاسب مالي'],
  'suppliers.delete': ['مدير النظام'],

  /* Purchases */
  'purchases.create': ['مدير النظام', 'أمين مخزن'],
  'purchases.receive': ['مدير النظام', 'أمين مخزن'],
  'purchases.delete': ['مدير النظام'],

  /* Finance & Treasury */
  'finance.write': ['مدير النظام', 'محاسب مالي'],
  'finance.delete': ['مدير النظام'],

  /* HR & Payroll */
  'employees.write': ['مدير النظام'],
  'employees.paySalary': ['مدير النظام', 'محاسب مالي'],
  'employees.delete': ['مدير النظام'],

  /* Reports */
  'reports.financial': ['مدير النظام', 'محاسب مالي'],
  'reports.sales': ['مدير النظام', 'محاسب مالي', 'مسؤول مبيعات'],
  'reports.inventory': ['مدير النظام', 'محاسب مالي', 'أمين مخزن'],

  /* System Settings & Users */
  'settings.manage': ['مدير النظام'],
};

const ROLE_CAPABILITY_SUMMARY: Record<UserRole, readonly string[]> = {
  'مدير النظام': [
    'صلاحية كاملة على جميع الوحدات والإعدادات والمستخدمين',
    'اعتماد وحذف السجلات المالية والمخزنية والتجارية',
    'الاطلاع الشامل على الخزينة والرواتب وهوامش الربح',
  ],
  'محاسب مالي': [
    'إدارة الخزينة وسندات القبض والصرف والمصروفات التشغيلية',
    'تحصيل دفعات الفواتير وصرف مسير الرواتب الشهرية',
    'مراجعة ذمم العملاء والموردين والتقارير المالية وتقييم المخزون',
  ],
  'مسؤول مبيعات': [
    'إضافة وتعديل بيانات العملاء ومتابعة كشوفات فواتيرهم',
    'إصدار فواتير المبيعات الضريبية وطباعتها',
    'الاستعلام عن توفر المخزون وأسعار البيع وتقارير المبيعات',
  ],
  'أمين مخزن': [
    'إضافة وتعديل الأصناف والتصنيفات وإجراء تسويات الجرد المخزني',
    'إدارة الموردين وإنشاء أوامر الشراء وتأكيد الاستلام بالمستودع',
    'متابعة تنبيهات النواقص وتقارير الجرد المخزني',
  ],
};

@Injectable({
  providedIn: 'root',
})
export class PermissionService {
  private readonly auth = inject(AuthService);

  readonly role = computed(() => this.auth.currentRole());

  readonly roleSummaryList = computed(() => {
    const r = this.role();
    return r ? ROLE_CAPABILITY_SUMMARY[r] : [];
  });

  readonly maxInvoiceDiscountPercent = computed(() => {
    const r = this.role();
    if (r === 'مدير النظام') return 50;
    if (r === 'مسؤول مبيعات') return 5;
    return 0;
  });

  canAccessModule(moduleKey: ErpModuleKey): boolean {
    const currentRole = this.role();
    if (!currentRole) return false;
    return MODULE_ACCESS_MATRIX[moduleKey].includes(currentRole);
  }

  can(action: PermissionAction): boolean {
    const currentRole = this.role();
    if (!currentRole) return false;
    return ACTION_PERMISSION_MATRIX[action].includes(currentRole);
  }
}
