import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  PaymentMethod,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-purchase-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormsModule, ModalDialog, Pagination],
  template: `
    <div class="erp-page">
      <div class="page-header">
        <div class="page-title-group">
          <h1>أوامر وفواتير الشراء (التوريد المخزني)</h1>
          <p>تسجيل فواتير المشتريات من الموردين وتغذية كميات المستودع تلقائياً عند الاستلام</p>
        </div>

        <div class="page-actions">
          @if (perms.can('purchases.create')) {
            <button type="button" class="btn btn-gold" (click)="openCreatePurchase()">
              + إنشاء أمر شراء جديد
            </button>
          } @else {
            <span class="badge badge-gold">وضع مراجعة فواتير المشتريات (عرض فقط)</span>
          }
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-info">
            <span class="stat-label">إجمالي المشتريات</span>
            <strong class="stat-value"
              >{{ store.totalPurchasesCost() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">{{ store.purchases().length }} أوامر شراء مسجلة</span>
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
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-emerald">
          <div class="stat-info">
            <span class="stat-label">توريدات مستلمة بالمستودع</span>
            <strong class="stat-value">{{ receivedCount() }} أمر توريد</strong>
            <span class="stat-sub">تمت إضافتها لأرصدة المخزون</span>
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
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-obsidian">
          <div class="stat-info">
            <span class="stat-label">المدفوع للموردين</span>
            <strong class="stat-value"
              >{{ totalPaidToSuppliers() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">مقيدة في سندات الصرف</span>
          </div>
          <div class="stat-icon icon-obsidian">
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
      </div>

      <div class="surface-card">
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
                placeholder="ابحث برقم أمر الشراء أو اسم المورد..."
                [value]="searchText()"
                (input)="searchText.set($any($event.target).value); currentPage.set(1)"
              />
            </div>

            <select
              class="filter-select"
              [value]="statusFilter()"
              (change)="statusFilter.set($any($event.target).value); currentPage.set(1)"
            >
              <option value="ALL">جميع الحالات</option>
              <option value="Received">مستلم بالمستودع</option>
              <option value="Pending">قيد التوريد</option>
            </select>
          </div>

          <span class="badge badge-gold">الأوامر: {{ filteredPurchases().length }}</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>رقم الأمر</th>
                <th>المورد</th>
                <th>التاريخ</th>
                <th>عدد البنود</th>
                <th>الإجمالي بالضريبة</th>
                <th>المدفوع</th>
                <th>حالة الاستلام</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (po of paginatedPurchases(); track po.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ po.purchaseNumber }}</span>
                  </td>
                  <td class="cell-primary">{{ po.supplierName }}</td>
                  <td>{{ po.date }}</td>
                  <td>{{ po.items.length || 1 }} صنف</td>
                  <td class="cell-money">
                    {{ po.totalAmount | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td class="cell-money">
                    {{ po.paidAmount | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td>
                    @if (po.status === 'Received') {
                      <span class="badge badge-success">مستلم بالمستودع</span>
                    } @else {
                      <span class="badge badge-warning">قيد الشحن / التوريد</span>
                    }
                  </td>
                  <td>
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn-icon"
                        title="معاينة التفاصيل"
                        (click)="viewPurchase(po)"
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
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      </button>

                      @if (po.status === 'Pending' && perms.can('purchases.receive')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-emerald"
                          title="تأكيد استلام البضاعة وتغذية المخزون"
                          (click)="confirmReceive(po)"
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
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </button>
                      }

                      @if (perms.can('purchases.delete')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          title="حذف"
                          (click)="confirmDelete(po)"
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
                      <h3>لا توجد أوامر شراء</h3>
                      <p>أنشئ أمر شراء جديد لتغذية المستودع بالأصناف.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [currentPage]="currentPage()"
          [totalItems]="filteredPurchases().length"
          [pageSize]="pageSize"
          (pageChange)="currentPage.set($event)"
        />
      </div>
    </div>

    <!-- Create Purchase ShowDialog -->
    <app-modal
      [isOpen]="createModalOpen()"
      title="إنشاء أمر / فاتورة شراء جديدة"
      subtitle="عند اختيار (مستلم بالمستودع) تتم زيادة كميات الأصناف تلقائياً"
      size="xl"
      (closed)="createModalOpen.set(false)"
    >
      <div class="form-grid-3" style="margin-bottom: 16px;">
        <div class="form-group">
          <label>رقم أمر الشراء</label>
          <input
            type="text"
            class="form-control"
            [ngModel]="draftNumber()"
            (ngModelChange)="draftNumber.set($event)"
          />
        </div>

        <div class="form-group">
          <label>المورد <span class="req">*</span></label>
          <select
            class="form-control"
            [ngModel]="draftSupplierId()"
            (ngModelChange)="draftSupplierId.set($event)"
          >
            @for (s of store.suppliers(); track s.id) {
              <option [value]="s.id">{{ s.name }}</option>
            }
          </select>
        </div>

        <div class="form-group">
          <label>حالة التوريد المخزني</label>
          <select
            class="form-control"
            [ngModel]="draftStatus()"
            (ngModelChange)="draftStatus.set($event)"
          >
            <option value="Received">مستلم بالمستودع فوراً (يزيد المخزون)</option>
            <option value="Pending">طلب قيد التوريد والشحن</option>
          </select>
        </div>

        <div class="form-group">
          <label>تاريخ الأمر</label>
          <input
            type="date"
            class="form-control"
            [ngModel]="draftDate()"
            (ngModelChange)="draftDate.set($event)"
          />
        </div>

        <div class="form-group">
          <label>المبلغ المسدد للمورد الآن ({{ store.currency() }})</label>
          <input
            type="number"
            class="form-control"
            min="0"
            [ngModel]="draftPaid()"
            (ngModelChange)="draftPaid.set($event)"
          />
        </div>

        <div class="form-group">
          <label>وسيلة الدفع</label>
          <select
            class="form-control"
            [ngModel]="draftPaymentMethod()"
            (ngModelChange)="draftPaymentMethod.set($event)"
          >
            <option value="تحويل بنكي">تحويل بنكي</option>
            <option value="نقداً">نقداً</option>
            <option value="شيك">شيك</option>
          </select>
        </div>
      </div>

      <div class="section-divider">
        <span>الأصناف المشتراة ({{ draftItems().length }})</span>
        <button type="button" class="btn btn-obsidian btn-sm" (click)="addLine()">
          + إضافة صنف
        </button>
      </div>

      <div class="table-responsive" style="margin-bottom: 16px;">
        <table class="erp-table">
          <thead>
            <tr>
              <th>الصنف</th>
              <th style="width:120px;">الكمية المشتراة</th>
              <th style="width:150px;">تكلفة الوحدة</th>
              <th style="width:150px;">الإجمالي</th>
              <th style="width:60px;">حذف</th>
            </tr>
          </thead>
          <tbody>
            @for (item of draftItems(); track $index) {
              <tr>
                <td>
                  <select
                    class="form-control"
                    [ngModel]="item.productId"
                    (ngModelChange)="onSelectProduct($index, $event)"
                  >
                    @for (p of store.products(); track p.id) {
                      <option [value]="p.id">{{ p.name }} (الحالي: {{ p.stock }})</option>
                    }
                  </select>
                </td>
                <td>
                  <input
                    type="number"
                    class="form-control"
                    min="1"
                    [ngModel]="item.quantity"
                    (ngModelChange)="onLineChange($index, $event, item.unitCost)"
                  />
                </td>
                <td>
                  <input
                    type="number"
                    class="form-control"
                    min="0"
                    [ngModel]="item.unitCost"
                    (ngModelChange)="onLineChange($index, item.quantity, $event)"
                  />
                </td>
                <td class="cell-money">
                  {{ item.total | number: '1.0-2' }} {{ store.currency() }}
                </td>
                <td>
                  <button
                    type="button"
                    class="btn-icon btn-icon-danger"
                    [disabled]="draftItems().length <= 1"
                    (click)="removeLine($index)"
                  >
                    ×
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div
        style="background: var(--obsidian-900); color:#fff; border-radius:12px; padding:14px 20px; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px;"
      >
        <span
          >قبل الضريبة:
          <strong>{{ draftSubtotal() | number: '1.0-2' }} {{ store.currency() }}</strong></span
        >
        <span
          >الضريبة ({{ store.settings().vatRate }}%):
          <strong>{{ draftTax() | number: '1.0-2' }} {{ store.currency() }}</strong></span
        >
        <span style="color:var(--gold-300); font-size:16px;"
          >الإجمالي الكلي:
          <strong>{{ draftGrandTotal() | number: '1.0-2' }} {{ store.currency() }}</strong></span
        >
      </div>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="createModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="submitPurchase()">
          اعتماد أمر الشراء
        </button>
      </div>
    </app-modal>

    <!-- View Purchase Details ShowDialog -->
    <app-modal
      [isOpen]="viewModalOpen()"
      title="تفاصيل أمر الشراء والتوريد"
      [subtitle]="selectedPurchase()?.purchaseNumber || ''"
      size="lg"
      (closed)="viewModalOpen.set(false)"
    >
      @if (selectedPurchase(); as po) {
        <div
          style="background:var(--gold-50); border:1px solid var(--gold-200); border-radius:12px; padding:14px 18px; margin-bottom:16px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px;"
        >
          <div>
            <strong>المورد: {{ po.supplierName }}</strong>
            <div style="font-size:12.5px; color:var(--text-secondary);">التاريخ: {{ po.date }}</div>
          </div>
          <div>
            <strong>الإجمالي: {{ po.totalAmount | number: '1.0-2' }} {{ store.currency() }}</strong>
            <div style="font-size:12.5px; color:var(--success-text);">
              المدفوع: {{ po.paidAmount | number: '1.0-2' }} {{ store.currency() }}
            </div>
          </div>
        </div>

        <table class="erp-table">
          <thead>
            <tr>
              <th>الصنف</th>
              <th>الكمية</th>
              <th>تكلفة الوحدة</th>
              <th>الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            @for (it of po.items; track $index) {
              <tr>
                <td class="cell-primary">{{ it.productName }}</td>
                <td>{{ it.quantity }}</td>
                <td>{{ it.unitCost | number: '1.0-2' }} {{ store.currency() }}</td>
                <td class="cell-money">{{ it.total | number: '1.0-2' }} {{ store.currency() }}</td>
              </tr>
            }
          </tbody>
        </table>
      }

      <div modal-footer>
        <button type="button" class="btn btn-gold" (click)="viewModalOpen.set(false)">إغلاق</button>
      </div>
    </app-modal>
  `,
})
export class PurchaseList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly statusFilter = signal<'ALL' | PurchaseStatus>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly createModalOpen = signal<boolean>(false);
  readonly viewModalOpen = signal<boolean>(false);
  readonly selectedPurchase = signal<Purchase | null>(null);

  readonly draftNumber = signal<string>('');
  readonly draftSupplierId = signal<string>('');
  readonly draftStatus = signal<PurchaseStatus>('Received');
  readonly draftDate = signal<string>(new Date().toISOString().slice(0, 10));
  readonly draftPaid = signal<number>(0);
  readonly draftPaymentMethod = signal<PaymentMethod>('تحويل بنكي');
  readonly draftItems = signal<PurchaseItem[]>([]);

  readonly receivedCount = computed(
    () => this.store.purchases().filter((p) => p.status === 'Received').length,
  );

  readonly totalPaidToSuppliers = computed(() =>
    this.store.purchases().reduce((sum, p) => sum + Number(p.paidAmount || 0), 0),
  );

  readonly filteredPurchases = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const st = this.statusFilter();
    return this.store.purchases().filter((p) => {
      const matchSt = st === 'ALL' || p.status === st;
      const matchQ =
        !q ||
        p.purchaseNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  });

  readonly paginatedPurchases = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredPurchases().slice(start, start + this.pageSize);
  });

  readonly draftSubtotal = computed(() =>
    this.draftItems().reduce((sum, i) => sum + Number(i.total || 0), 0),
  );

  readonly draftTax = computed(
    () =>
      Math.round(this.draftSubtotal() * ((this.store.settings().vatRate || 15) / 100) * 100) / 100,
  );

  readonly draftGrandTotal = computed(
    () => Math.round((this.draftSubtotal() + this.draftTax()) * 100) / 100,
  );

  openCreatePurchase(): void {
    const prefix = this.store.settings().purchasePrefix || 'PO-2026-';
    const nextIdx = String(this.store.purchases().length + 1).padStart(3, '0');
    const sup = this.store.suppliers()[0];
    const prod = this.store.products()[0];

    this.draftNumber.set(`${prefix}${nextIdx}`);
    this.draftSupplierId.set(sup?.id || '');
    this.draftStatus.set('Received');
    this.draftDate.set(new Date().toISOString().slice(0, 10));
    this.draftPaymentMethod.set('تحويل بنكي');

    if (prod?.id) {
      const lineTotal = prod.costPrice * 5;
      this.draftItems.set([
        {
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          quantity: 5,
          unitCost: prod.costPrice,
          total: lineTotal,
        },
      ]);
      this.draftPaid.set(
        Math.round(lineTotal * (1 + (this.store.settings().vatRate || 15) / 100) * 100) / 100,
      );
    } else {
      this.draftItems.set([]);
      this.draftPaid.set(0);
    }

    this.createModalOpen.set(true);
  }

  addLine(): void {
    const prod = this.store.products()[0];
    if (!prod?.id) return;
    this.draftItems.update((list) => [
      ...list,
      {
        productId: prod.id!,
        productName: prod.name,
        sku: prod.sku,
        quantity: 2,
        unitCost: prod.costPrice,
        total: prod.costPrice * 2,
      },
    ]);
  }

  removeLine(index: number): void {
    this.draftItems.update((list) => list.filter((_, i) => i !== index));
  }

  onSelectProduct(index: number, productId: string): void {
    const prod = this.store.products().find((p) => p.id === productId);
    if (!prod?.id) return;
    this.draftItems.update((list) =>
      list.map((it, i) =>
        i === index
          ? {
              productId: prod.id!,
              productName: prod.name,
              sku: prod.sku,
              quantity: it.quantity,
              unitCost: prod.costPrice,
              total: prod.costPrice * it.quantity,
            }
          : it,
      ),
    );
  }

  onLineChange(index: number, qty: number, cost: number): void {
    const q = Math.max(1, Number(qty || 1));
    const c = Math.max(0, Number(cost || 0));
    this.draftItems.update((list) =>
      list.map((it, i) =>
        i === index
          ? { ...it, quantity: q, unitCost: c, total: Math.round(q * c * 100) / 100 }
          : it,
      ),
    );
  }

  submitPurchase(): void {
    if (!this.perms.can('purchases.create')) return;
    if (!this.draftSupplierId() || this.draftItems().length === 0) return;
    const sup = this.store.suppliers().find((s) => s.id === this.draftSupplierId());
    const grand = this.draftGrandTotal();
    const paid = Math.min(grand, Math.max(0, Number(this.draftPaid() || 0)));

    const payload: Purchase = {
      purchaseNumber: this.draftNumber(),
      supplierId: this.draftSupplierId(),
      supplierName: sup?.name || 'مورد عام',
      date: this.draftDate(),
      items: this.draftItems(),
      subtotal: this.draftSubtotal(),
      taxAmount: this.draftTax(),
      totalAmount: grand,
      paidAmount: paid,
      status: this.draftStatus(),
    };

    this.store.createPurchase(payload, this.draftPaymentMethod()).subscribe({
      next: () => {
        this.createModalOpen.set(false);
        this.toast.success(
          'تم اعتماد أمر الشراء بنجاح',
          payload.status === 'Received'
            ? 'تمت زيادة أرصدة الأصناف في المستودع تلقائياً'
            : 'تم حفظ الأمر بحالة قيد التوريد',
        );
      },
    });
  }

  viewPurchase(po: Purchase): void {
    this.selectedPurchase.set(po);
    this.viewModalOpen.set(true);
  }

  async confirmReceive(po: Purchase): Promise<void> {
    if (!this.perms.can('purchases.receive')) return;
    const ok = await this.dialog.confirm({
      title: 'تأكيد استلام التوريد المخزني',
      message: `هل تم استلام بضاعة الأمر "${po.purchaseNumber}" فعلياً؟ سيتم إضافة الكميات إلى أرصدة المستودع فوراً.`,
      confirmText: 'نعم، استلام وتغذية المخزون',
      variant: 'success',
    });
    if (!ok) return;

    this.store.markPurchaseReceived(po).subscribe({
      next: () => this.toast.success('تم استلام البضاعة وتحديث أرصدة المخزون'),
    });
  }

  async confirmDelete(po: Purchase): Promise<void> {
    if (!po.id || !this.perms.can('purchases.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'حذف أمر الشراء',
      message: `هل أنت متأكد من حذف أمر الشراء "${po.purchaseNumber}"؟`,
      confirmText: 'حذف',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deletePurchase(po.id).subscribe({
      next: () => this.toast.success('تم حذف أمر الشراء'),
    });
  }
}
