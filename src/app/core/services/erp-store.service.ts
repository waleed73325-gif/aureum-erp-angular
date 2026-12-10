import { Injectable, computed, inject, signal } from '@angular/core';
import { forkJoin, Observable, of, switchMap, tap } from 'rxjs';
import { ApiService } from './api.service';
import {
  Category,
  CompanySettings,
  Customer,
  Employee,
  FinancialTransaction,
  Invoice,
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

  loadAll(force = false): void {
    if (this.initialized() && !force) {
      return;
    }

    this.loading.set(true);

    forkJoin({
      settings: this.api.getSingleton<CompanySettings>('settings'),
      customers: this.api.getList<Customer>('customers'),
      suppliers: this.api.getList<Supplier>('suppliers'),
      categories: this.api.getList<Category>('categories'),
      products: this.api.getList<Product>('products'),
      invoices: this.api.getList<Invoice>('invoices'),
      purchases: this.api.getList<Purchase>('purchases'),
      transactions: this.api.getList<FinancialTransaction>('transactions'),
      employees: this.api.getList<Employee>('employees'),
      users: this.api.getList<User>('users'),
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
  createInvoice(
    invoice: Invoice,
    paymentMethod: PaymentMethod = 'تحويل بنكي',
  ): Observable<Invoice> {
    return this.api.post<Invoice>('invoices', invoice).pipe(
      tap((created) => this.invoices.update((list) => [created, ...list])),
      switchMap((created) => {
        const sideEffects: Observable<unknown>[] = [];

        // 1. Deduct stock for each sold item
        for (const item of invoice.items) {
          const product = this.products().find((p) => p.id === item.productId);
          if (product?.id) {
            const newStock = Math.max(0, Number(product.stock) - Number(item.quantity));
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
            voucherNumber: `VCH-${Date.now().toString().slice(-6)}`,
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
    const newPaid = Math.min(invoice.totalAmount, Number(invoice.paidAmount) + Number(amountToPay));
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
          if (customer?.id) {
            tasks.push(
              this.updateCustomer(customer.id, {
                balance: Math.max(0, Number(customer.balance || 0) - Number(amountToPay)),
              }),
            );
          }

          tasks.push(
            this.addTransaction({
              voucherNumber: `VCH-${Date.now().toString().slice(-6)}`,
              type: 'Income',
              category: 'تحصيل فواتير مبيعات',
              amount: Number(amountToPay),
              date: new Date().toISOString().slice(0, 10),
              paymentMethod,
              partyName: invoice.customerName,
              reference: invoice.invoiceNumber,
              description: `سداد دفعة مستحقة للفاتورة ${invoice.invoiceNumber}`,
            }),
          );

          return forkJoin(tasks).pipe(switchMap(() => of(updated)));
        }),
      );
  }

  deleteInvoice(id: string): Observable<void> {
    return this.api
      .delete('invoices', id)
      .pipe(tap(() => this.invoices.update((list) => list.filter((i) => i.id !== id))));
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

        // 1. Increase stock if status is Received
        if (purchase.status === 'Received') {
          for (const item of purchase.items) {
            const product = this.products().find((p) => p.id === item.productId);
            if (product?.id) {
              const newStock = Number(product.stock) + Number(item.quantity);
              sideEffects.push(
                this.updateProduct(product.id, {
                  stock: newStock,
                  costPrice: Number(item.unitCost) || product.costPrice,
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
              voucherNumber: `VCH-${Date.now().toString().slice(-6)}`,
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
        for (const item of purchase.items) {
          const product = this.products().find((p) => p.id === item.productId);
          if (product?.id) {
            tasks.push(
              this.updateProduct(product.id, {
                stock: Number(product.stock) + Number(item.quantity),
              }),
            );
          }
        }
        return tasks.length > 0 ? forkJoin(tasks).pipe(switchMap(() => of(updated))) : of(updated);
      }),
    );
  }

  deletePurchase(id: string): Observable<void> {
    return this.api
      .delete('purchases', id)
      .pipe(tap(() => this.purchases.update((list) => list.filter((p) => p.id !== id))));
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
