import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../environments/environment';
import { App } from './app';
import { AuthService } from './core/services/auth.service';
import { ErpStoreService } from './core/services/erp-store.service';
import { PermissionService } from './core/services/permission.service';
import { aggregateItemQuantities, nextSequenceCode } from './core/utils/erp-sequence.util';
import { CustomerList } from './features/customers/pages/customer-list';
import { Pagination } from './shared/components/pagination/pagination';
import { DialogService } from './shared/services/dialog.service';
import { ToastService } from './shared/services/toast.service';

describe('Aureum Mini ERP Core, Sync & RBAC', () => {
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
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

  it('should generate collision-free sequence codes after deletions and merge duplicate line items', () => {
    // Deleted CUS-002 from 1..4 should still produce CUS-005 (not CUS-004)
    expect(nextSequenceCode(['CUS-001', 'CUS-003', 'CUS-004'], 'CUS-', 3, 1)).toBe('CUS-005');
    // >= 10 should format as CUS-010 (not CUS-0010)
    expect(nextSequenceCode(['CUS-009'], 'CUS-', 3, 1)).toBe('CUS-010');

    const aggregated = aggregateItemQuantities([
      { productId: 'p1', quantity: 2 },
      { productId: 'p2', quantity: 1 },
      { productId: 'p1', quantity: 3 },
    ]);
    expect(aggregated.get('p1')?.quantity).toBe(5);
    expect(aggregated.get('p2')?.quantity).toBe(1);
  });

  it('should reject an orphan erp_access_token without a valid stored user and never elevate to admin', () => {
    TestBed.resetTestingModule();
    localStorage.setItem('erp_access_token', 'forged-token');

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);

    expect(auth.currentUser()).toBeNull();
    expect(auth.isLoggedIn()).toBe(false);
    expect(localStorage.getItem('erp_access_token')).toBeNull();
  });

  it('should authenticate via POST /auth/login and persist JWT accessToken', () => {
    const auth = TestBed.inject(AuthService);

    let loginResult: { success: boolean; message?: string } | undefined;
    auth.login('admin', '123456').subscribe((res) => (loginResult = res));

    const req = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'admin', password: '123456' });

    req.flush({
      accessToken: 'jwt-real-token-123',
      user: {
        id: '1',
        username: 'admin',
        fullName: 'وليد الشرعبي',
        role: 'مدير النظام',
        email: 'admin@aureum-erp.com',
        phone: '770000001',
        status: 'Active',
      },
    });

    expect(loginResult?.success).toBe(true);
    expect(auth.isLoggedIn()).toBe(true);
    expect(localStorage.getItem('erp_access_token')).toBe('jwt-real-token-123');
  });

  it('should load only role-authorized resources in ErpStoreService.loadAll()', () => {
    const auth = TestBed.inject(AuthService);
    const store = TestBed.inject(ErpStoreService);

    auth.currentUser.set({
      id: '3',
      username: 'sales',
      fullName: 'سارة العتيبي',
      role: 'مسؤول مبيعات',
      email: 'sales@aureum-erp.com',
      phone: '770000022',
      status: 'Active',
    });

    store.loadAll(true);

    // Allowed endpoints for sales rep
    httpMock.expectOne(`${environment.apiUrl}/settings`).flush({
      companyName: 'مجموعة أوريوم التجارية',
      companyTagline: '',
      taxNumber: '',
      crNumber: '',
      currency: 'ر.س',
      vatRate: 15,
      phone: '',
      email: '',
      address: '',
      invoicePrefix: 'INV-2026-',
      purchasePrefix: 'PO-2026-',
    });
    httpMock.expectOne(`${environment.apiUrl}/customers`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/categories`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/products`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/invoices`).flush([]);

    // Forbidden endpoints for sales rep MUST NOT be requested
    httpMock.expectNone(`${environment.apiUrl}/users`);
    httpMock.expectNone(`${environment.apiUrl}/employees`);
    httpMock.expectNone(`${environment.apiUrl}/transactions`);
    httpMock.expectNone(`${environment.apiUrl}/suppliers`);
    httpMock.expectNone(`${environment.apiUrl}/purchases`);

    expect(store.initialized()).toBe(true);
  });

  it('should validate aggregate stock and execute atomic backend invoice creation & deletion with role-scoped refreshes', () => {
    const auth = TestBed.inject(AuthService);
    const store = TestBed.inject(ErpStoreService);

    auth.currentUser.set({
      id: '1',
      username: 'admin',
      fullName: 'وليد الشرعبي',
      role: 'مدير النظام',
      email: 'admin@aureum-erp.com',
      phone: '770000001',
      status: 'Active',
    });

    store.products.set([
      {
        id: 'p1',
        sku: 'PRD-1001',
        name: 'لابتوب أعمال',
        categoryId: '1',
        categoryName: 'حواسيب',
        unit: 'جهاز',
        costPrice: 1000,
        sellingPrice: 1500,
        stock: 5,
        minStock: 2,
        status: 'Active',
      },
    ]);
    store.customers.set([
      {
        id: 'c1',
        code: 'CUS-001',
        name: 'أحمد محمد',
        email: 'a@example.com',
        phone: '770000001',
        company: 'شركة النور',
        city: 'الرياض',
        balance: 0,
        status: 'Active',
      },
    ]);

    // Validate duplicate lines totaling 6 > 5 stock
    const invalidCheck = store.validateInvoiceStock([
      {
        productId: 'p1',
        productName: 'لابتوب أعمال',
        sku: 'PRD-1001',
        quantity: 3,
        unitPrice: 1500,
        total: 4500,
      },
      {
        productId: 'p1',
        productName: 'لابتوب أعمال',
        sku: 'PRD-1001',
        quantity: 3,
        unitPrice: 1500,
        total: 4500,
      },
    ]);
    expect(invalidCheck.valid).toBe(false);
    expect(invalidCheck.errors.length).toBe(1);

    // Create invoice with single atomic POST /invoices call
    store
      .createInvoice({
        invoiceNumber: 'INV-2026-010',
        customerId: 'c1',
        customerName: 'أحمد محمد',
        date: '2026-12-11',
        dueDate: '2026-12-26',
        items: [
          {
            productId: 'p1',
            productName: 'لابتوب أعمال',
            sku: 'PRD-1001',
            quantity: 2,
            unitPrice: 1500,
            total: 3000,
          },
          {
            productId: 'p1',
            productName: 'لابتوب أعمال',
            sku: 'PRD-1001',
            quantity: 2,
            unitPrice: 1500,
            total: 3000,
          },
        ],
        subtotal: 6000,
        discount: 0,
        taxRate: 0,
        taxAmount: 0,
        totalAmount: 6000,
        paidAmount: 1000,
        status: 'Partial',
      })
      .subscribe();

    const postInv = httpMock.expectOne(`${environment.apiUrl}/invoices`);
    expect(postInv.request.method).toBe('POST');
    expect(postInv.request.body.paymentMethod).toBe('تحويل بنكي');
    postInv.flush({ ...postInv.request.body, id: 'inv-10' });

    // Refreshes authorized side-effect resources from MySQL backend
    httpMock
      .expectOne(`${environment.apiUrl}/products`)
      .flush([{ ...store.products()[0], stock: 1 }]);
    httpMock
      .expectOne(`${environment.apiUrl}/customers`)
      .flush([{ ...store.customers()[0], balance: 5000 }]);
    httpMock.expectOne(`${environment.apiUrl}/transactions`).flush([
      {
        id: 'trx-10',
        voucherNumber: 'VCH-2026-105',
        type: 'Income',
        category: 'تحصيل فواتير مبيعات',
        amount: 1000,
        date: '2026-12-11',
        paymentMethod: 'تحويل بنكي',
        partyName: 'أحمد محمد',
        reference: 'INV-2026-010',
        description: 'تحصيل',
      },
    ]);

    expect(store.products()[0].stock).toBe(1);
    expect(store.customers()[0].balance).toBe(5000);
    expect(store.transactions().length).toBe(1);

    // Delete invoice -> backend reverses atomically, store refreshes synced resources
    store.deleteInvoice('inv-10').subscribe();

    const delInv = httpMock.expectOne(`${environment.apiUrl}/invoices/inv-10`);
    expect(delInv.request.method).toBe('DELETE');
    delInv.flush(null);

    httpMock
      .expectOne(`${environment.apiUrl}/products`)
      .flush([{ ...store.products()[0], stock: 5 }]);
    httpMock
      .expectOne(`${environment.apiUrl}/customers`)
      .flush([{ ...store.customers()[0], balance: 0 }]);
    httpMock.expectOne(`${environment.apiUrl}/transactions`).flush([]);

    expect(store.products()[0].stock).toBe(5);
    expect(store.customers()[0].balance).toBe(0);
    expect(store.transactions().length).toBe(0);
  });

  it('should automatically clamp Pagination back to previous page when last item on page is deleted', () => {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('currentPage', 2);
    fixture.componentRef.setInput('totalItems', 8);
    fixture.componentRef.setInput('pageSize', 7);

    const emittedPages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((p) => emittedPages.push(p));

    fixture.detectChanges();
    expect(emittedPages).toEqual([]);

    // Delete the 8th item -> totalItems becomes 7 -> maxPage becomes 1
    fixture.componentRef.setInput('totalItems', 7);
    fixture.detectChanges();

    expect(emittedPages).toEqual([1]);
  });

  it('should prevent double submission with isSaving signal while save request is pending', () => {
    const auth = TestBed.inject(AuthService);
    auth.currentUser.set({
      id: '1',
      username: 'admin',
      fullName: 'وليد الشرعبي',
      role: 'مدير النظام',
      email: 'admin@aureum-erp.com',
      phone: '770000001',
      status: 'Active',
    });

    const fixture = TestBed.createComponent(CustomerList);
    const component = fixture.componentInstance;
    fixture.detectChanges();

    component.openAddDialog();
    component.customerForm.patchValue({
      name: 'عميل تجريبي',
      company: 'شركة الاختبار',
      phone: '0500000001',
      email: 'test@example.com',
      city: 'الرياض',
    });

    // Double click rapidly before response returns
    component.saveCustomer();
    component.saveCustomer();

    expect(component.isSaving()).toBe(true);
    const req = httpMock.expectOne(`${environment.apiUrl}/customers`);
    expect(req.request.method).toBe('POST');

    req.flush({ ...req.request.body, id: 'cust-new' });
    expect(component.isSaving()).toBe(false);
    expect(component.formModalOpen()).toBe(false);
  });
});
