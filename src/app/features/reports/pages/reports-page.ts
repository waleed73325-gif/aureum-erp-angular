import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { ToastService } from '../../../shared/services/toast.service';

type ReportTab = 'financial' | 'sales' | 'inventory';

@Component({
  selector: 'app-reports-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe],
  template: `
    <div class="erp-page">
      <div class="page-header no-print">
        <div class="page-title-group">
          <h1>مركز التقارير التحليلية</h1>
          <p>التقارير المتاحة وفق صلاحيتك الوظيفية الحالية ({{ perms.role() }})</p>
        </div>

        <div class="page-actions">
          <button type="button" class="btn btn-outline" (click)="exportCsv()">
            تصدير التقرير (CSV / Excel)
          </button>
          <button type="button" class="btn btn-gold" (click)="printReport()">
            طباعة التقرير الرسمي
          </button>
        </div>
      </div>

      <!-- Role-Scoped Report Tabs -->
      <div class="report-tabs no-print">
        @if (perms.can('reports.financial')) {
          <button
            type="button"
            class="tab-pill"
            [class.active]="activeTab() === 'financial'"
            (click)="activeTab.set('financial')"
          >
            الملخص المالي وقائمة التدفقات
          </button>
        }

        @if (perms.can('reports.sales')) {
          <button
            type="button"
            class="tab-pill"
            [class.active]="activeTab() === 'sales'"
            (click)="activeTab.set('sales')"
          >
            تقرير مبيعات العملاء والذمم
          </button>
        }

        @if (perms.can('reports.inventory')) {
          <button
            type="button"
            class="tab-pill"
            [class.active]="activeTab() === 'inventory'"
            (click)="activeTab.set('inventory')"
          >
            تقرير الجرد وتقييم المخزون
          </button>
        }
      </div>

      @switch (activeTab()) {
        @case ('financial') {
          @if (perms.can('reports.financial')) {
            <div class="stats-grid">
              <div class="stat-card">
                <div class="stat-info">
                  <span class="stat-label">إجمالي إيرادات المبيعات</span>
                  <strong class="stat-value"
                    >{{ store.totalSalesRevenue() | number: '1.0-2' }}
                    {{ store.currency() }}</strong
                  >
                  <span class="stat-sub">شامل ضريبة القيمة المضافة</span>
                </div>
              </div>
              <div class="stat-card stat-obsidian">
                <div class="stat-info">
                  <span class="stat-label">إجمالي تكلفة المشتريات</span>
                  <strong class="stat-value"
                    >{{ store.totalPurchasesCost() | number: '1.0-2' }}
                    {{ store.currency() }}</strong
                  >
                  <span class="stat-sub">التوريدات المخزنية</span>
                </div>
              </div>
              <div class="stat-card stat-emerald">
                <div class="stat-info">
                  <span class="stat-label">صافي السيولة النقدية بالخزينة</span>
                  <strong class="stat-value"
                    >{{ store.netTreasuryBalance() | number: '1.0-2' }}
                    {{ store.currency() }}</strong
                  >
                  <span class="stat-sub">المقبوضات ناقصاً المصروفات</span>
                </div>
              </div>
            </div>

            <div class="surface-card">
              <div class="card-toolbar">
                <strong>توزيع المصروفات والإيرادات حسب التصنيف المحاسبي</strong>
              </div>
              <div class="table-responsive">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>التصنيف المحاسبي</th>
                      <th>نوع الحركة</th>
                      <th>عدد السندات</th>
                      <th>إجمالي المبلغ</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (row of categoryBreakdown(); track row.key) {
                      <tr>
                        <td class="cell-primary">{{ row.category }}</td>
                        <td>
                          @if (row.type === 'Income') {
                            <span class="badge badge-success">إيرادات</span>
                          } @else {
                            <span class="badge badge-danger">مصروفات</span>
                          }
                        </td>
                        <td>{{ row.count }} سند</td>
                        <td class="cell-money">
                          {{ row.total | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }

        @case ('sales') {
          @if (perms.can('reports.sales')) {
            <div class="surface-card">
              <div class="card-toolbar">
                <strong>تحليل مساهمة العملاء وحجم الفوترة والتحصيل</strong>
              </div>
              <div class="table-responsive">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>الكود</th>
                      <th>العميل والشركة</th>
                      <th>عدد الفواتير</th>
                      <th>إجمالي المبيعات</th>
                      <th>المدفوع</th>
                      <th>الرصيد المستحق</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (c of customerSalesReport(); track c.code) {
                      <tr>
                        <td>
                          <span class="cell-code">{{ c.code }}</span>
                        </td>
                        <td>
                          <span class="cell-primary">{{ c.name }}</span>
                          <span class="cell-sub">{{ c.company }}</span>
                        </td>
                        <td>{{ c.invoicesCount }}</td>
                        <td class="cell-money">
                          {{ c.totalBilled | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                        <td class="cell-money" style="color:var(--success-text);">
                          {{ c.totalPaid | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                        <td class="cell-money" style="color:var(--danger-text);">
                          {{ c.balance | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }

        @case ('inventory') {
          @if (perms.can('reports.inventory')) {
            <div class="surface-card">
              <div class="card-toolbar">
                <strong>تقرير الجرد المخزني وتقييم الأصناف بالمستودع</strong>
              </div>
              <div class="table-responsive">
                <table class="erp-table">
                  <thead>
                    <tr>
                      <th>كود SKU</th>
                      <th>اسم الصنف</th>
                      <th>الكمية</th>
                      <th>إجمالي التكلفة</th>
                      <th>إجمالي القيمة البيعية</th>
                      <th>الربح المتوقع</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (p of store.products(); track p.id) {
                      <tr>
                        <td>
                          <span class="cell-code">{{ p.sku }}</span>
                        </td>
                        <td class="cell-primary">{{ p.name }}</td>
                        <td>{{ p.stock }} {{ p.unit }}</td>
                        <td class="cell-money">
                          {{ p.stock * p.costPrice | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                        <td class="cell-money">
                          {{ p.stock * p.sellingPrice | number: '1.0-2' }} {{ store.currency() }}
                        </td>
                        <td class="cell-money" style="color:var(--success-text);">
                          {{ p.stock * (p.sellingPrice - p.costPrice) | number: '1.0-2' }}
                          {{ store.currency() }}
                        </td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }
      }
    </div>
  `,
  styles: [
    `
      .report-tabs {
        display: flex;
        gap: 10px;
        flex-wrap: wrap;
        background: var(--bg-surface);
        padding: 8px;
        border-radius: 14px;
        border: 1px solid var(--border-color);
        width: fit-content;
      }

      .tab-pill {
        padding: 10px 18px;
        border-radius: 10px;
        border: 0;
        background: transparent;
        color: var(--text-secondary);
        font-size: 13.5px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.18s ease;

        &:hover {
          color: var(--obsidian-900);
          background: var(--gold-50);
        }

        &.active {
          background: var(--obsidian-900);
          color: var(--gold-300);
          box-shadow: 0 4px 12px rgba(18, 23, 32, 0.18);
        }
      }
    `,
  ],
})
export class ReportsPage {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly toast = inject(ToastService);

  readonly activeTab = signal<ReportTab>('financial');

  constructor() {
    effect(() => {
      if (this.perms.can('reports.financial')) {
        this.activeTab.set('financial');
      } else if (this.perms.can('reports.sales')) {
        this.activeTab.set('sales');
      } else if (this.perms.can('reports.inventory')) {
        this.activeTab.set('inventory');
      }
    });
  }

  readonly categoryBreakdown = computed(() => {
    const map = new Map<
      string,
      { key: string; category: string; type: string; count: number; total: number }
    >();
    for (const t of this.store.transactions()) {
      const key = `${t.type}-${t.category}`;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.total += Number(t.amount || 0);
      } else {
        map.set(key, {
          key,
          category: t.category,
          type: t.type,
          count: 1,
          total: Number(t.amount || 0),
        });
      }
    }
    return Array.from(map.values());
  });

  readonly customerSalesReport = computed(() =>
    this.store.customers().map((c) => {
      const invs = this.store
        .invoices()
        .filter((i) => i.customerId === c.id || i.customerName === c.name);
      const totalBilled = invs.reduce((s, i) => s + Number(i.totalAmount || 0), 0);
      const totalPaid = invs.reduce((s, i) => s + Number(i.paidAmount || 0), 0);
      return {
        code: c.code,
        name: c.name,
        company: c.company,
        invoicesCount: invs.length,
        totalBilled,
        totalPaid,
        balance: Number(c.balance || 0),
      };
    }),
  );

  printReport(): void {
    window.print();
  }

  exportCsv(): void {
    let csvContent = '\uFEFF';
    if (this.activeTab() === 'inventory' && this.perms.can('reports.inventory')) {
      csvContent += 'SKU,اسم الصنف,التصنيف,الكمية,سعر التكلفة,سعر البيع\n';
      for (const p of this.store.products()) {
        csvContent += `"${p.sku}","${p.name}","${p.categoryName}",${p.stock},${p.costPrice},${p.sellingPrice}\n`;
      }
    } else if (this.activeTab() === 'sales' && this.perms.can('reports.sales')) {
      csvContent += 'الكود,العميل,الشركة,عدد الفواتير,إجمالي المبيعات,الرصيد المستحق\n';
      for (const c of this.customerSalesReport()) {
        csvContent += `"${c.code}","${c.name}","${c.company}",${c.invoicesCount},${c.totalBilled},${c.balance}\n`;
      }
    } else if (this.perms.can('reports.financial')) {
      csvContent += 'التصنيف,النوع,عدد السندات,الإجمالي\n';
      for (const r of this.categoryBreakdown()) {
        csvContent += `"${r.category}","${r.type}",${r.count},${r.total}\n`;
      }
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aureum-erp-report-${this.activeTab()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    this.toast.success('تم تصدير التقرير بنجاح', 'تم تحميل ملف CSV متوافق مع برنامج Excel');
  }
}
