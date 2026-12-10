import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  FinancialTransaction,
  PaymentMethod,
  TransactionType,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-finance-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  template: `
    <div class="erp-page">
      <div class="page-header no-print">
        <div class="page-title-group">
          <h1>المالية والخزينة والمصروفات</h1>
          <p>إدارة سندات القبض وسندات الصرف والمصروفات التشغيلية ومتابعة التدفق النقدي</p>
        </div>

        <div class="page-actions">
          <button type="button" class="btn btn-obsidian" (click)="openVoucherDialog('Expense')">
            - تسجيل سند صرف / مصروف
          </button>
          <button type="button" class="btn btn-gold" (click)="openVoucherDialog('Income')">
            + تسجيل سند قبض جديد
          </button>
        </div>
      </div>

      <div class="stats-grid no-print">
        <div class="stat-card">
          <div class="stat-info">
            <span class="stat-label">صافي رصيد الخزينة الحالي</span>
            <strong class="stat-value"
              >{{ store.netTreasuryBalance() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">السيولة الصافية المتاحة</span>
          </div>
          <div class="stat-icon">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <rect x="2" y="5" width="20" height="14" rx="2" />
              <line x1="2" y1="10" x2="22" y2="10" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-emerald">
          <div class="stat-info">
            <span class="stat-label">إجمالي المقبوضات (سندات القبض)</span>
            <strong class="stat-value"
              >{{ store.totalIncome() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">التدفقات النقدية الداخلة</span>
          </div>
          <div class="stat-icon icon-emerald">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-ruby">
          <div class="stat-info">
            <span class="stat-label">إجمالي المصروفات (سندات الصرف)</span>
            <strong class="stat-value"
              >{{ store.totalExpenses() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">التدفقات النقدية الخارجة</span>
          </div>
          <div class="stat-icon icon-ruby">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="23 18 13.5 8.5 8.5 13.5 1 6" />
            </svg>
          </div>
        </div>
      </div>

      <div class="surface-card no-print">
        <div class="card-toolbar">
          <div class="toolbar-filters">
            <div class="search-box">
              <span class="search-icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </span>
              <input
                type="search"
                placeholder="ابحث برقم السند، الجهة، التصنيف أو البيان..."
                [value]="searchText()"
                (input)="searchText.set($any($event.target).value); currentPage.set(1)"
              />
            </div>

            <select
              class="filter-select"
              [value]="typeFilter()"
              (change)="typeFilter.set($any($event.target).value); currentPage.set(1)"
            >
              <option value="ALL">جميع السندات المالية</option>
              <option value="Income">سندات القبض (إيرادات)</option>
              <option value="Expense">سندات الصرف (مصروفات)</option>
            </select>
          </div>

          <span class="badge badge-gold">عدد السندات: {{ filteredTransactions().length }}</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>رقم السند</th>
                <th>النوع</th>
                <th>التصنيف المالي</th>
                <th>الطرف المقابل والبيان</th>
                <th>التاريخ</th>
                <th>وسيلة الدفع</th>
                <th>المبلغ</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (trx of paginatedTransactions(); track trx.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ trx.voucherNumber }}</span>
                  </td>
                  <td>
                    @if (trx.type === 'Income') {
                      <span class="badge badge-success">سند قبض (+)</span>
                    } @else {
                      <span class="badge badge-danger">سند صرف (-)</span>
                    }
                  </td>
                  <td>
                    <span class="badge badge-gold">{{ trx.category }}</span>
                  </td>
                  <td>
                    <span class="cell-primary">{{ trx.partyName }}</span>
                    <span class="cell-sub">{{ trx.description }}</span>
                  </td>
                  <td>{{ trx.date }}</td>
                  <td>{{ trx.paymentMethod }}</td>
                  <td
                    class="cell-money"
                    [style.color]="
                      trx.type === 'Income' ? 'var(--success-text)' : 'var(--danger-text)'
                    "
                  >
                    {{ trx.type === 'Income' ? '+' : '-' }} {{ trx.amount | number: '1.0-2' }}
                    {{ store.currency() }}
                  </td>
                  <td>
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn-icon"
                        title="معاينة وطباعة السند"
                        (click)="openVoucherPreview(trx)"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                        >
                          <polyline points="6 9 6 2 18 2 18 9" />
                          <path
                            d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"
                          />
                          <rect x="6" y="14" width="12" height="8" />
                        </svg>
                      </button>
                      @if (perms.can('finance.delete')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          title="حذف السند"
                          (click)="confirmDelete(trx)"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                          >
                            <polyline points="3 6 5 6 21 6" />
                            <path
                              d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                            />
                          </svg>
                        </button>
                      }
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8">
                    <div class="empty-state">
                      <h3>لا توجد حركات مالية مطابقة</h3>
                      <p>سجّل أول سند قبض أو صرف من الأزرار العلوية.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [currentPage]="currentPage()"
          [totalItems]="filteredTransactions().length"
          [pageSize]="pageSize"
          (pageChange)="currentPage.set($event)"
        />
      </div>
    </div>

    <!-- Add Voucher ShowDialog -->
    <app-modal
      [isOpen]="voucherModalOpen()"
      [title]="
        voucherForm.controls.type.value === 'Income'
          ? 'تسجيل سند قبض مالي'
          : 'تسجيل سند صرف / مصروف'
      "
      subtitle="يتم تحديث صافي الخزينة والتقارير المالية فوراً"
      size="md"
      (closed)="voucherModalOpen.set(false)"
    >
      <form [formGroup]="voucherForm" (ngSubmit)="saveVoucher()">
        <div class="form-grid">
          <div class="form-group">
            <label>رقم السند</label>
            <input type="text" class="form-control" formControlName="voucherNumber" />
          </div>

          <div class="form-group">
            <label>نوع السند <span class="req">*</span></label>
            <select class="form-control" formControlName="type">
              <option value="Income">سند قبض (توريد للخزينة)</option>
              <option value="Expense">سند صرف (صرف من الخزينة)</option>
            </select>
          </div>

          <div class="form-group">
            <label>التصنيف المحاسبي <span class="req">*</span></label>
            <select class="form-control" formControlName="category">
              <option value="تحصيل فواتير مبيعات">تحصيل فواتير مبيعات</option>
              <option value="إيرادات خدمات واستشارات">إيرادات خدمات واستشارات</option>
              <option value="إيجارات ومقرات">إيجارات ومقرات</option>
              <option value="رواتب وأجور">رواتب وأجور</option>
              <option value="تشغيل وخدمات لوجستية">تشغيل وخدمات لوجستية</option>
              <option value="تسويق وإعلان">تسويق وإعلان</option>
              <option value="مشتريات وتوريدات مخزنية">مشتريات وتوريدات مخزنية</option>
              <option value="مصروفات إدارية متنوعة">مصروفات إدارية متنوعة</option>
            </select>
          </div>

          <div class="form-group">
            <label>المبلغ ({{ store.currency() }}) <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="amount" min="1" />
          </div>

          <div class="form-group">
            <label>الجهة / المستفيد / الدافع <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="partyName"
              placeholder="اسم العميل أو الجهة"
            />
          </div>

          <div class="form-group">
            <label>وسيلة الدفع <span class="req">*</span></label>
            <select class="form-control" formControlName="paymentMethod">
              <option value="تحويل بنكي">تحويل بنكي</option>
              <option value="نقداً">نقداً</option>
              <option value="بطاقة / شبكة">بطاقة / شبكة</option>
              <option value="شيك">شيك</option>
            </select>
          </div>

          <div class="form-group">
            <label>تاريخ السند</label>
            <input type="date" class="form-control" formControlName="date" />
          </div>

          <div class="form-group">
            <label>رقم المرجع (اختياري)</label>
            <input
              type="text"
              class="form-control"
              formControlName="reference"
              placeholder="رقم شيك / حوالة / فاتورة"
            />
          </div>

          <div class="form-group col-span-2">
            <label>البيان التفصيلي <span class="req">*</span></label>
            <textarea
              class="form-control"
              formControlName="description"
              placeholder="اكتب شرحاً واضحاً للعملية المالية..."
            ></textarea>
          </div>
        </div>
      </form>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="voucherModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="saveVoucher()">
          اعتماد وحفظ السند
        </button>
      </div>
    </app-modal>

    <!-- Printable Voucher Preview ShowDialog -->
    <app-modal
      [isOpen]="previewModalOpen()"
      [title]="selectedVoucher()?.type === 'Income' ? 'سند قبض رسمي' : 'سند صرف رسمي'"
      [subtitle]="selectedVoucher()?.voucherNumber || ''"
      size="md"
      (closed)="previewModalOpen.set(false)"
    >
      @if (selectedVoucher(); as v) {
        <div
          style="border: 2px solid var(--gold-400); border-radius: 14px; padding: 20px; background: var(--bg-subtle);"
        >
          <div
            style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-color); padding-bottom:12px; margin-bottom:14px;"
          >
            <div>
              <strong style="font-size:17px; color:var(--obsidian-900);">{{
                store.settings().companyName
              }}</strong>
              <div style="font-size:12px; color:var(--text-secondary);">
                الرقم الضريبي: {{ store.settings().taxNumber }}
              </div>
            </div>
            <div
              style="background:var(--obsidian-900); color:var(--gold-300); padding:8px 14px; border-radius:10px; font-weight:800;"
            >
              {{ v.amount | number: '1.0-2' }} {{ store.currency() }}
            </div>
          </div>

          <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px; font-size:13.5px;">
            <div>
              <span style="color:var(--text-muted);">رقم السند:</span>
              <strong>{{ v.voucherNumber }}</strong>
            </div>
            <div>
              <span style="color:var(--text-muted);">التاريخ:</span> <strong>{{ v.date }}</strong>
            </div>
            <div>
              <span style="color:var(--text-muted);">الطرف المقابل:</span>
              <strong>{{ v.partyName }}</strong>
            </div>
            <div>
              <span style="color:var(--text-muted);">وسيلة الدفع:</span>
              <strong>{{ v.paymentMethod }}</strong>
            </div>
            <div style="grid-column:span 2;">
              <span style="color:var(--text-muted);">التصنيف:</span>
              <strong>{{ v.category }}</strong>
            </div>
            <div
              style="grid-column:span 2; background:#fff; padding:10px 12px; border-radius:8px; border:1px solid var(--border-color);"
            >
              <span style="color:var(--text-muted); display:block; margin-bottom:4px;"
                >وذلك عن (البيان):</span
              >
              <strong>{{ v.description }}</strong>
            </div>
          </div>
        </div>
      }

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="previewModalOpen.set(false)">
          إغلاق
        </button>
        <button type="button" class="btn btn-gold" (click)="printVoucher()">طباعة السند</button>
      </div>
    </app-modal>
  `,
})
export class FinanceList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly typeFilter = signal<'ALL' | TransactionType>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly voucherModalOpen = signal<boolean>(false);
  readonly previewModalOpen = signal<boolean>(false);
  readonly selectedVoucher = signal<FinancialTransaction | null>(null);

  readonly filteredTransactions = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const t = this.typeFilter();
    return this.store.transactions().filter((trx) => {
      const matchType = t === 'ALL' || trx.type === t;
      const matchQ =
        !q ||
        trx.voucherNumber.toLowerCase().includes(q) ||
        trx.partyName.toLowerCase().includes(q) ||
        trx.category.toLowerCase().includes(q) ||
        trx.description.toLowerCase().includes(q);
      return matchType && matchQ;
    });
  });

  readonly paginatedTransactions = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredTransactions().slice(start, start + this.pageSize);
  });

  readonly voucherForm = this.fb.nonNullable.group({
    voucherNumber: ['', Validators.required],
    type: ['Income' as TransactionType, Validators.required],
    category: ['تحصيل فواتير مبيعات', Validators.required],
    amount: [0, [Validators.required, Validators.min(1)]],
    date: [new Date().toISOString().slice(0, 10), Validators.required],
    paymentMethod: ['تحويل بنكي' as PaymentMethod, Validators.required],
    partyName: ['', Validators.required],
    reference: [''],
    description: ['', Validators.required],
  });

  openVoucherDialog(type: TransactionType): void {
    const nextNum = 101 + this.store.transactions().length;
    this.voucherForm.reset({
      voucherNumber: `VCH-2026-${nextNum}`,
      type,
      category: type === 'Income' ? 'تحصيل فواتير مبيعات' : 'مصروفات إدارية متنوعة',
      amount: 0,
      date: new Date().toISOString().slice(0, 10),
      paymentMethod: 'تحويل بنكي',
      partyName: '',
      reference: '',
      description: '',
    });
    this.voucherModalOpen.set(true);
  }

  saveVoucher(): void {
    if (this.voucherForm.invalid) {
      this.voucherForm.markAllAsTouched();
      return;
    }
    const raw = this.voucherForm.getRawValue();
    this.store
      .addTransaction({
        ...raw,
        amount: Number(raw.amount),
      })
      .subscribe({
        next: () => {
          this.voucherModalOpen.set(false);
          this.toast.success(
            raw.type === 'Income' ? 'تم قيد سند القبض بنجاح' : 'تم قيد سند الصرف بنجاح',
          );
        },
      });
  }

  openVoucherPreview(trx: FinancialTransaction): void {
    this.selectedVoucher.set(trx);
    this.previewModalOpen.set(true);
  }

  printVoucher(): void {
    window.print();
  }

  async confirmDelete(trx: FinancialTransaction): Promise<void> {
    if (!trx.id || !this.perms.can('finance.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'تأكيد حذف السند المالي',
      message: `هل أنت متأكد من حذف السند "${trx.voucherNumber}" بقيمة ${trx.amount} ${this.store.currency()}؟`,
      confirmText: 'حذف السند',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteTransaction(trx.id).subscribe({
      next: () => this.toast.success('تم حذف السند المالي بنجاح'),
    });
  }
}
