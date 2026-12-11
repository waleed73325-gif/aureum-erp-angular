import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, Observable, of, switchMap, tap } from 'rxjs';
import { ApiService } from './api.service';
import { PermissionService } from './permission.service';
import { aggregateItemQuantities, generateVoucherNumber } from '../utils/erp-sequence.util';
import {
  Category,
  CompanySettings,
  Customer,
  Employee,
  FinancialTransaction,
  Invoice,
  InvoiceItem,
  PaymentMethod,
  Product,
  Purchase,
  Supplier,
  User,
} from '../models/erp.models';

const DEFAULT_SETTINGS: CompanySettings = {
  companyName: 'مجموعة أوريوم التجارية',
  companyTagline: 'حلول الأعمال والتوريدات المتكاملة',
  taxNumber: '310485920100003',
  crNumber: '1010849320',
  currency: 'ر.س',
  vatRate: 15,
  phone: '920014580',
  email: 'info@aureum-erp.com',
  address: 'الرياض - طريق الملك فهد - برج الأعمال الذهبي',
  invoicePrefix: 'INV-2026-',
  purchasePrefix: 'PO-2026-',
};

@Injectable({
  providedIn: 'root',
})
export class ErpStoreService {
  private readonly api = inject(ApiService);
  private readonly perms = inject(PermissionService);

  private loadedForRole: string | null = null;

  readonly loading = signal<boolean>(false);
  readonly initialized = signal<boolean>(false);

  readonly settings = signal<CompanySettings>(DEFAULT_SETTINGS);
  readonly customers = signal<Customer[]>([]);
  readonly suppliers = signal<Supplier[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly products = signal<Product[]>([]);
  readonly invoices = signal<Invoice[]>([]);
  readonly purchases = signal<Purchase[]>([]);
  readonly transactions = signal<FinancialTransaction[]>([]);
  readonly employees = signal<Employee[]>([]);
  readonly users = signal<User[]>([]);

  /* ==================== Computed Global Metrics ==================== */
  readonly currency = computed(() => this.settings().currency || 'ر.س');

  readonly lowStockProducts = computed(() =>
    this.products().filter((p) => p.status === 'Active' && p.stock <= p.minStock),
  );

  readonly pendingInvoices = computed(() =>
    this.invoices().filter((inv) => inv.status === 'Pending' || inv.status === 'Partial'),
  );

  readonly totalSalesRevenue = computed(() =>
    this.invoices()
      .filter((inv) => inv.status !== 'Cancelled')
      .reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0),
  );

  readonly totalPurchasesCost = computed(() =>
    this.purchases()
      .filter((po) => po.status !== 'Cancelled')
      .reduce((sum, po) => sum + Number(po.totalAmount || 0), 0),
  );

  readonly totalIncome = computed(() =>
    this.transactions()
      .filter((t) => t.type === 'Income')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0),
  );

  readonly totalExpenses = computed(() =>
    this.transactions()
      .filter((t) => t.type === 'Expense')
      .reduce((sum, t) => sum + Number(t.amount || 0), 0),
  );

  readonly netTreasuryBalance = computed(() => this.totalIncome() - this.totalExpenses());

  readonly inventoryValuation = computed(() =>
    this.products().reduce((sum, p) => sum + Number(p.costPrice || 0) * Number(p.stock || 0), 0),
  );

  reset(): void {
    this.initialized.set(false);
    this.loading.set(false);
    this.loadedForRole = null;
    this.settings.set(DEFAULT_SETTINGS);
    this.customers.set([]);
    this.suppliers.set([]);
    this.categories.set([]);
    this.products.set([]);
    this.invoices.set([]);
    this.purchases.set([]);
    this.transactions.set([]);
    this.employees.set([]);
    this.users.set([]);
  }

  loadAll(force = false): void {
    const role = this.perms.role();
    if (this.initialized() && !force && this.loadedForRole === role) {
      return;
    }

    this.loading.set(true);

    const canTransactions =
      this.perms.canAccessModule('finance') ||
      this.perms.can('dashboard.viewFinancials') ||
      this.perms.can('reports.financial');

    forkJoin({
      settings: this.api.getSingleton<CompanySettings>('settings'),
      customers: this.perms.canAccessModule('customers')
        ? this.api.getList<Customer>('customers')
        : of<Customer[]>([]),
      suppliers: this.perms.canAccessModule('suppliers')
        ? this.api.getList<Supplier>('suppliers')
        : of<Supplier[]>([]),
      categories: this.perms.canAccessModule('inventory')
        ? this.api.getList<Category>('categories')
        : of<Category[]>([]),
      products: this.perms.canAccessModule('inventory')
        ? this.api.getList<Product>('products')
        : of<Product[]>([]),
      invoices: this.perms.canAccessModule('invoices')
        ? this.api.getList<Invoice>('invoices')
        : of<Invoice[]>([]),
      purchases: this.perms.canAccessModule('purchases')
        ? this.api.getList<Purchase>('purchases')
        : of<Purchase[]>([]),
      transactions: canTransactions
        ? this.api.getList<FinancialTransaction>('transactions')
        : of<FinancialTransaction[]>([]),
      employees: this.perms.canAccessModule('employees')
        ? this.api.getList<Employee>('employees')
        : of<Employee[]>([]),
      users: this.perms.canAccessModule('settings')
        ? this.api.getList<User>('users')
        : of<User[]>([]),
    }).subscribe({
      next: (res) => {
        if (res.settings) this.settings.set(res.settings);
        this.customers.set(res.customers);
        this.suppliers.set(res.suppliers);
        this.categories.set(res.categories);
        this.products.set(res.products);
        this.invoices.set(res.invoices);
        this.purchases.set(res.purchases);
        this.transactions.set(res.transactions);
        this.employees.set(res.employees);
        this.users.set(res.users);
        this.loadedForRole = role;
        this.initialized.set(true);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  /* ==================== Customers CRUD ==================== */
  addCustomer(payload: Customer): Observable<Customer> {
    return this.api
      .post<Customer>('customers', payload)
      .pipe(tap((created) => this.customers.update((list) => [created, ...list])));
  }

  updateCustomer(id: string, payload: Partial<Customer>): Observable<Customer> {
    return this.api
      .patch<Customer>('customers', id, payload)
      .pipe(
        tap((updated) =>
          this.customers.update((list) => list.map((c) => (c.id === id ? updated : c))),
        ),
      );
  }

  deleteCustomer(id: string): Observable<void> {
    return this.api
      .delete('customers', id)
      .pipe(tap(() => this.customers.update((list) => list.filter((c) => c.id !== id))));
  }

  /* ==================== Suppliers CRUD ==================== */
  addSupplier(payload: Supplier): Observable<Supplier> {
    return this.api
      .post<Supplier>('suppliers', payload)
      .pipe(tap((created) => this.suppliers.update((list) => [created, ...list])));
  }

  updateSupplier(id: string, payload: Partial<Supplier>): Observable<Supplier> {
    return this.api
      .patch<Supplier>('suppliers', id, payload)
      .pipe(
        tap((updated) =>
          this.suppliers.update((list) => list.map((s) => (s.id === id ? updated : s))),
        ),
      );
  }

  deleteSupplier(id: string): Observable<void> {
    return this.api
      .delete('suppliers', id)
      .pipe(tap(() => this.suppliers.update((list) => list.filter((s) => s.id !== id))));
  }

  /* ==================== Categories & Products CRUD ==================== */
  addCategory(payload: Category): Observable<Category> {
    return this.api
      .post<Category>('categories', payload)
      .pipe(tap((created) => this.categories.update((list) => [...list, created])));
  }

  deleteCategory(id: string): Observable<void> {
    return this.api
      .delete('categories', id)
      .pipe(tap(() => this.categories.update((list) => list.filter((c) => c.id !== id))));
  }

  addProduct(payload: Product): Observable<Product> {
    return this.api
      .post<Product>('products', payload)
      .pipe(tap((created) => this.products.update((list) => [created, ...list])));
  }

  updateProduct(id: string, payload: Partial<Product>): Observable<Product> {
    return this.api
      .patch<Product>('products', id, payload)
      .pipe(
        tap((updated) =>
          this.products.update((list) => list.map((p) => (p.id === id ? updated : p))),
        ),
      );
  }

  deleteProduct(id: string): Observable<void> {
    return this.api
      .delete('products', id)
      .pipe(tap(() => this.products.update((list) => list.filter((p) => p.id !== id))));
  }

  /* ==================== Sales Invoices (Synchronized with Stock, Customer Balance & Treasury) ==================== */
  validateInvoiceStock(items: readonly InvoiceItem[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];
    const aggregated = aggregateItemQuantities(items);

    for (const [productId, info] of aggregated.entries()) {
      const product = this.products().find((p) => p.id === productId);
      if (!product) {
        errors.push(`الصنف برقم (${productId}) غير موجود في سجل المخزون.`);
        continue;
      }
      if (info.quantity > Number(product.stock)) {
        errors.push(
          `الكمية المطلوبة من "${product.name}" (${info.quantity}) تتجاوز المتاح بالمخزون (${product.stock})`,
        );
      }
    }

    return { valid: errors.length === 0, errors };
  }

  createInvoice(
    invoice: Invoice,
    paymentMethod: PaymentMethod = 'تحويل بنكي',
  ): Observable<Invoice> {
    return this.api.post<Invoice>('invoices', invoice).pipe(
      tap((created) => this.invoices.update((list) => [created, ...list])),
      switchMap((created) => {
        const sideEffects: Observable<unknown>[] = [];

        // 1. Deduct aggregated stock once per distinct productId
        const aggregatedItems = aggregateItemQuantities(invoice.items);
        for (const [productId, info] of aggregatedItems.entries()) {
          const product = this.products().find((p) => p.id === productId);
          if (product?.id) {
            const newStock = Math.max(0, Number(product.stock) - info.quantity);
            sideEffects.push(this.updateProduct(product.id, { stock: newStock }));
          }
        }

        // 2. Update customer receivable balance if unpaid portion exists
        const unpaid = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
        if (unpaid > 0 && invoice.customerId) {
          const customer = this.customers().find((c) => c.id === invoice.customerId);
          if (customer?.id) {
            sideEffects.push(
              this.updateCustomer(customer.id, {
                balance: Number(customer.balance || 0) + unpaid,
              }),
            );
          }
        }

        // 3. Record automatic income receipt voucher if paidAmount > 0
        if (Number(invoice.paidAmount) > 0) {
          const voucher: FinancialTransaction = {
            voucherNumber: generateVoucherNumber(this.transactions().map((t) => t.voucherNumber)),
            type: 'Income',
            category: 'تحصيل فواتير مبيعات',
            amount: Number(invoice.paidAmount),
            date: invoice.date,
            paymentMethod,
            partyName: invoice.customerName,
            reference: invoice.invoiceNumber,
            description: `تحصيل دفعة على فاتورة مبيعات رقم ${invoice.invoiceNumber}`,
          };
          sideEffects.push(this.addTransaction(voucher));
        }

        return sideEffects.length > 0
          ? forkJoin(sideEffects).pipe(switchMap(() => of(created)))
          : of(created);
      }),
    );
  }

  recordInvoicePayment(
    invoice: Invoice,
    amountToPay: number,
    paymentMethod: PaymentMethod,
  ): Observable<Invoice> {
    const remaining = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
    const effectivePay = Math.min(remaining, Math.max(0, Number(amountToPay)));
    const newPaid = Math.min(invoice.totalAmount, Number(invoice.paidAmount) + effectivePay);
    const newStatus = newPaid >= invoice.totalAmount ? 'Paid' : 'Partial';

    return this.api
      .patch<Invoice>('invoices', invoice.id!, {
        paidAmount: newPaid,
        status: newStatus,
      })
      .pipe(
        tap((updated) =>
          this.invoices.update((list) => list.map((i) => (i.id === invoice.id ? updated : i))),
        ),
        switchMap((updated) => {
          const tasks: Observable<unknown>[] = [];

          const customer = this.customers().find((c) => c.id === invoice.customerId);
          if (customer?.id && effectivePay > 0) {
            tasks.push(
              this.updateCustomer(customer.id, {
                balance: Math.max(0, Number(customer.balance || 0) - effectivePay),
              }),
            );
          }

          if (effectivePay > 0) {
            tasks.push(
              this.addTransaction({
                voucherNumber: generateVoucherNumber(
                  this.transactions().map((t) => t.voucherNumber),
                ),
                type: 'Income',
                category: 'تحصيل فواتير مبيعات',
                amount: effectivePay,
                date: new Date().toISOString().slice(0, 10),
                paymentMethod,
                partyName: invoice.customerName,
                reference: invoice.invoiceNumber,
                description: `سداد دفعة مستحقة للفاتورة ${invoice.invoiceNumber}`,
              }),
            );
          }

          return tasks.length > 0
            ? forkJoin(tasks).pipe(switchMap(() => of(updated)))
            : of(updated);
        }),
      );
  }

  deleteInvoice(id: string): Observable<void> {
    const invoice = this.invoices().find((i) => i.id === id);

    return this.api.delete('invoices', id).pipe(
      tap(() => this.invoices.update((list) => list.filter((i) => i.id !== id))),
      switchMap(() => {
        if (!invoice || invoice.status === 'Cancelled') {
          return of(void 0);
        }

        const reversals: Observable<unknown>[] = [];

        // 1. Restore aggregated stock per distinct productId
        const aggregatedItems = aggregateItemQuantities(invoice.items);
        for (const [productId, info] of aggregatedItems.entries()) {
          const product = this.products().find((p) => p.id === productId);
          if (product?.id) {
            reversals.push(
              this.updateProduct(product.id, {
                stock: Number(product.stock) + info.quantity,
              }),
            );
          }
        }

        // 2. Subtract unpaid receivable balance from customer
        const unpaid = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
        if (unpaid > 0 && invoice.customerId) {
          const customer = this.customers().find((c) => c.id === invoice.customerId);
          if (customer?.id) {
            reversals.push(
              this.updateCustomer(customer.id, {
                balance: Math.max(0, Number(customer.balance || 0) - unpaid),
              }),
            );
          }
        }

        // 3. Remove linked income receipt vouchers
        const linkedTransactions = this.transactions().filter(
          (t) => t.id && t.type === 'Income' && t.reference === invoice.invoiceNumber,
        );
        for (const trx of linkedTransactions) {
          reversals.push(this.deleteTransaction(trx.id!));
        }

        return reversals.length > 0
          ? forkJoin(reversals).pipe(switchMap(() => of(void 0)))
          : of(void 0);
      }),
    );
  }

  /* ==================== Purchases (Synchronized with Stock, Supplier Balance & Treasury) ==================== */
  createPurchase(
    purchase: Purchase,
    paymentMethod: PaymentMethod = 'تحويل بنكي',
  ): Observable<Purchase> {
    return this.api.post<Purchase>('purchases', purchase).pipe(
      tap((created) => this.purchases.update((list) => [created, ...list])),
      switchMap((created) => {
        const sideEffects: Observable<unknown>[] = [];

        // 1. Increase aggregated stock if status is Received
        if (purchase.status === 'Received') {
          const aggregatedItems = aggregateItemQuantities(purchase.items);
          for (const [productId, info] of aggregatedItems.entries()) {
            const product = this.products().find((p) => p.id === productId);
            if (product?.id) {
              const newStock = Number(product.stock) + info.quantity;
              sideEffects.push(
                this.updateProduct(product.id, {
                  stock: newStock,
                  costPrice: info.unitCost ?? product.costPrice,
                }),
              );
            }
          }
        }

        // 2. Update supplier balance for remaining payable amount
        const unpaid = Math.max(0, Number(purchase.totalAmount) - Number(purchase.paidAmount));
        if (unpaid > 0 && purchase.supplierId) {
          const supplier = this.suppliers().find((s) => s.id === purchase.supplierId);
          if (supplier?.id) {
            sideEffects.push(
              this.updateSupplier(supplier.id, {
                balance: Number(supplier.balance || 0) + unpaid,
              }),
            );
          }
        }

        // 3. Record automatic expense voucher if paidAmount > 0
        if (Number(purchase.paidAmount) > 0) {
          sideEffects.push(
            this.addTransaction({
              voucherNumber: generateVoucherNumber(this.transactions().map((t) => t.voucherNumber)),
              type: 'Expense',
              category: 'مشتريات وتوريدات مخزنية',
              amount: Number(purchase.paidAmount),
              date: purchase.date,
              paymentMethod,
              partyName: purchase.supplierName,
              reference: purchase.purchaseNumber,
              description: `سداد أمر شراء رقم ${purchase.purchaseNumber}`,
            }),
          );
        }

        return sideEffects.length > 0
          ? forkJoin(sideEffects).pipe(switchMap(() => of(created)))
          : of(created);
      }),
    );
  }

  markPurchaseReceived(purchase: Purchase): Observable<Purchase> {
    return this.api.patch<Purchase>('purchases', purchase.id!, { status: 'Received' }).pipe(
      tap((updated) =>
        this.purchases.update((list) => list.map((p) => (p.id === purchase.id ? updated : p))),
      ),
      switchMap((updated) => {
        const tasks: Observable<unknown>[] = [];
        const aggregatedItems = aggregateItemQuantities(purchase.items);
        for (const [productId, info] of aggregatedItems.entries()) {
          const product = this.products().find((p) => p.id === productId);
          if (product?.id) {
            tasks.push(
              this.updateProduct(product.id, {
                stock: Number(product.stock) + info.quantity,
              }),
            );
          }
        }
        return tasks.length > 0 ? forkJoin(tasks).pipe(switchMap(() => of(updated))) : of(updated);
      }),
    );
  }

  deletePurchase(id: string): Observable<void> {
    const purchase = this.purchases().find((p) => p.id === id);

    return this.api.delete('purchases', id).pipe(
      tap(() => this.purchases.update((list) => list.filter((p) => p.id !== id))),
      switchMap(() => {
        if (!purchase || purchase.status === 'Cancelled') {
          return of(void 0);
        }

        const reversals: Observable<unknown>[] = [];

        // 1. Deduct aggregated stock if purchase was Received
        if (purchase.status === 'Received') {
          const aggregatedItems = aggregateItemQuantities(purchase.items);
          for (const [productId, info] of aggregatedItems.entries()) {
            const product = this.products().find((p) => p.id === productId);
            if (product?.id) {
              reversals.push(
                this.updateProduct(product.id, {
                  stock: Math.max(0, Number(product.stock) - info.quantity),
                }),
              );
            }
          }
        }

        // 2. Subtract unpaid payable balance from supplier
        const unpaid = Math.max(0, Number(purchase.totalAmount) - Number(purchase.paidAmount));
        if (unpaid > 0 && purchase.supplierId) {
          const supplier = this.suppliers().find((s) => s.id === purchase.supplierId);
          if (supplier?.id) {
            reversals.push(
              this.updateSupplier(supplier.id, {
                balance: Math.max(0, Number(supplier.balance || 0) - unpaid),
              }),
            );
          }
        }

        // 3. Remove linked expense vouchers
        const linkedTransactions = this.transactions().filter(
          (t) => t.id && t.type === 'Expense' && t.reference === purchase.purchaseNumber,
        );
        for (const trx of linkedTransactions) {
          reversals.push(this.deleteTransaction(trx.id!));
        }

        return reversals.length > 0
          ? forkJoin(reversals).pipe(switchMap(() => of(void 0)))
          : of(void 0);
      }),
    );
  }

  /* ==================== Financial Transactions CRUD ==================== */
  addTransaction(payload: FinancialTransaction): Observable<FinancialTransaction> {
    return this.api
      .post<FinancialTransaction>('transactions', payload)
      .pipe(tap((created) => this.transactions.update((list) => [created, ...list])));
  }

  deleteTransaction(id: string): Observable<void> {
    return this.api
      .delete('transactions', id)
      .pipe(tap(() => this.transactions.update((list) => list.filter((t) => t.id !== id))));
  }

  /* ==================== Employees CRUD ==================== */
  addEmployee(payload: Employee): Observable<Employee> {
    return this.api
      .post<Employee>('employees', payload)
      .pipe(tap((created) => this.employees.update((list) => [created, ...list])));
  }

  updateEmployee(id: string, payload: Partial<Employee>): Observable<Employee> {
    return this.api
      .patch<Employee>('employees', id, payload)
      .pipe(
        tap((updated) =>
          this.employees.update((list) => list.map((e) => (e.id === id ? updated : e))),
        ),
      );
  }

  deleteEmployee(id: string): Observable<void> {
    return this.api
      .delete('employees', id)
      .pipe(tap(() => this.employees.update((list) => list.filter((e) => e.id !== id))));
  }

  /* ==================== Company Settings & Users CRUD ==================== */
  saveSettings(payload: CompanySettings): Observable<CompanySettings> {
    return this.api
      .putSingleton<CompanySettings>('settings', payload)
      .pipe(tap((saved) => this.settings.set(saved)));
  }

  addUser(payload: User): Observable<User> {
    return this.api
      .post<User>('users', payload)
      .pipe(tap((created) => this.users.update((list) => [...list, created])));
  }

  updateUser(id: string, payload: Partial<User>): Observable<User> {
    return this.api
      .patch<User>('users', id, payload)
      .pipe(
        tap((updated) => this.users.update((list) => list.map((u) => (u.id === id ? updated : u)))),
      );
  }

  deleteUser(id: string): Observable<void> {
    return this.api
      .delete('users', id)
      .pipe(tap(() => this.users.update((list) => list.filter((u) => u.id !== id))));
  }
}
