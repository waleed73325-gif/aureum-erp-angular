import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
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
  templateUrl: './reports-page.html',
  styleUrl: './reports-page.scss',
})
export class ReportsPage {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly toast = inject(ToastService);

  private readonly selectedTab = signal<ReportTab | null>(null);

  readonly activeTab = computed<ReportTab>(() => {
    const chosen = this.selectedTab();
    if (chosen && this.canViewTab(chosen)) return chosen;
    if (this.perms.can('reports.financial')) return 'financial';
    if (this.perms.can('reports.sales')) return 'sales';
    return 'inventory';
  });

  selectTab(tab: ReportTab): void {
    if (this.canViewTab(tab)) {
      this.selectedTab.set(tab);
    }
  }

  private canViewTab(tab: ReportTab): boolean {
    if (tab === 'financial') return this.perms.can('reports.financial');
    if (tab === 'sales') return this.perms.can('reports.sales');
    return this.perms.can('reports.inventory');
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
