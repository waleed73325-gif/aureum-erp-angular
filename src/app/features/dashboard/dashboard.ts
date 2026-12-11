import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { ErpStoreService } from '../../core/services/erp-store.service';
import { PermissionService } from '../../core/services/permission.service';
import { generateVoucherNumber, nextSequenceCode } from '../../core/utils/erp-sequence.util';
import { ToastService } from '../../shared/services/toast.service';
import { ModalDialog } from '../../shared/components/modal-dialog/modal-dialog';
import { PaymentMethod, TransactionType } from '../../core/models/erp.models';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, RouterLink, ReactiveFormsModule, ModalDialog],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  readonly auth = inject(AuthService);
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly quickCustomerModal = signal<boolean>(false);
  readonly quickVoucherModal = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);

  readonly roleWorkspaceLabel = computed(() => {
    switch (this.auth.currentRole()) {
      case 'مدير النظام':
        return 'نظرة تنفيذية شاملة — جميع المؤشرات المالية والتجارية والمخزنية';
      case 'محاسب مالي':
        return 'لوحة المتابعة المالية والمحاسبية — الخزينة والتحصيل والذمم';
      case 'مسؤول مبيعات':
        return 'لوحة عمليات المبيعات والعملاء — الفوترة ومتابعة التحصيل';
      case 'أمين مخزن':
        return 'لوحة إدارة المستودعات والإمداد — الجرد المخزني وأوامر التوريد';
      default:
        return 'لوحة المتابعة التشغيلية';
    }
  });

  readonly activeCustomersCount = computed(
    () => this.store.customers().filter((c) => c.status === 'Active').length,
  );

  readonly availableProductsCount = computed(
    () => this.store.products().filter((p) => p.status === 'Active' && p.stock > 0).length,
  );

  readonly totalStockUnits = computed(() =>
    this.store.products().reduce((s, p) => s + Number(p.stock || 0), 0),
  );

  readonly totalSalesCollected = computed(() =>
    this.store
      .invoices()
      .filter((i) => i.status !== 'Cancelled')
      .reduce((s, i) => s + Number(i.paidAmount || 0), 0),
  );

  readonly collectionRate = computed(() => {
    const valid = this.store.invoices().filter((i) => i.status !== 'Cancelled');
    const total = valid.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    if (total === 0) return 100;
    const paid = valid.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
    return Math.round((paid / total) * 100);
  });

  readonly invoiceStatusSummary = computed(() => {
    const list = this.store.invoices();
    const totalCount = Math.max(1, list.length);
    const paid = list.filter((i) => i.status === 'Paid').length;
    const partial = list.filter((i) => i.status === 'Partial').length;
    const pending = list.filter((i) => i.status === 'Pending').length;

    return {
      paid,
      partial,
      pending,
      paidPct: Math.round((paid / totalCount) * 100),
      partialPct: Math.round((partial / totalCount) * 100),
      pendingPct: Math.round((pending / totalCount) * 100),
    };
  });

  readonly financialBars = computed(() => {
    const sales = this.store.totalSalesRevenue();
    const purchases = this.store.totalPurchasesCost();
    const income = this.store.totalIncome();
    const expenses = this.store.totalExpenses();
    const maxVal = Math.max(1, sales, purchases, income, expenses);

    return [
      {
        label: 'إجمالي المبيعات',
        value: sales,
        pct: Math.max(10, Math.round((sales / maxVal) * 100)),
        tone: 'gold',
      },
      {
        label: 'المقبوضات النقدية',
        value: income,
        pct: Math.max(10, Math.round((income / maxVal) * 100)),
        tone: 'emerald',
      },
      {
        label: 'المشتريات المخزنية',
        value: purchases,
        pct: Math.max(10, Math.round((purchases / maxVal) * 100)),
        tone: 'obsidian',
      },
      {
        label: 'المصروفات التشغيلية',
        value: expenses,
        pct: Math.max(10, Math.round((expenses / maxVal) * 100)),
        tone: 'ruby',
      },
    ];
  });

  readonly recentInvoices = computed(() => this.store.invoices().slice(0, 5));
  readonly recentPurchases = computed(() => this.store.purchases().slice(0, 5));

  readonly quickCustomerForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    company: ['', Validators.required],
    phone: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    city: ['الرياض'],
  });

  readonly quickVoucherForm = this.fb.nonNullable.group({
    type: ['Income' as TransactionType, Validators.required],
    category: ['إيرادات متنوعة', Validators.required],
    amount: [0, [Validators.required, Validators.min(1)]],
    partyName: ['', Validators.required],
    paymentMethod: ['تحويل بنكي' as PaymentMethod, Validators.required],
    description: ['', Validators.required],
  });

  saveQuickCustomer(): void {
    if (!this.perms.can('customers.write') || this.isSaving()) return;
    if (this.quickCustomerForm.invalid) {
      this.quickCustomerForm.markAllAsTouched();
      return;
    }

    const raw = this.quickCustomerForm.getRawValue();
    const nextCode = nextSequenceCode(
      this.store.customers().map((c) => c.code),
      'CUS-',
      3,
      1,
    );

    this.isSaving.set(true);
    this.store
      .addCustomer({
        code: nextCode,
        name: raw.name,
        company: raw.company,
        phone: raw.phone,
        email: raw.email,
        city: raw.city,
        balance: 0,
        status: 'Active',
        createdAt: new Date().toISOString().slice(0, 10),
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.quickCustomerModal.set(false);
          this.quickCustomerForm.reset({ city: 'الرياض' });
          this.toast.success('تمت إضافة العميل بنجاح', `تم تسجيل "${raw.name}" في قاعدة البيانات`);
        },
      });
  }

  saveQuickVoucher(): void {
    if (!this.perms.can('finance.write') || this.isSaving()) return;
    if (this.quickVoucherForm.invalid) {
      this.quickVoucherForm.markAllAsTouched();
      return;
    }

    const raw = this.quickVoucherForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .addTransaction({
        voucherNumber: generateVoucherNumber(this.store.transactions().map((t) => t.voucherNumber)),
        type: raw.type,
        category: raw.category,
        amount: Number(raw.amount),
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: raw.paymentMethod,
        partyName: raw.partyName,
        description: raw.description,
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.quickVoucherModal.set(false);
          this.quickVoucherForm.reset({
            type: 'Income',
            category: 'إيرادات متنوعة',
            amount: 0,
            paymentMethod: 'تحويل بنكي',
          });
          this.toast.success('تم تسجيل السند المالي بنجاح');
        },
      });
  }
}
