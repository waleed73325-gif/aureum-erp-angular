import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  PaymentMethod,
  Purchase,
  PurchaseItem,
  PurchaseStatus,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-purchase-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormsModule, ModalDialog, Pagination],
  templateUrl: './purchase-list.html',
  styleUrl: './purchase-list.scss',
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
  readonly isSaving = signal<boolean>(false);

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
    const list = this.filteredPurchases();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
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
    if (!this.perms.can('purchases.create')) return;
    const prefix = this.store.settings().purchasePrefix || 'PO-2026-';
    const nextCode = nextSequenceCode(
      this.store.purchases().map((p) => p.purchaseNumber),
      prefix,
      3,
      1,
    );
    const sup = this.store.suppliers()[0];
    const prod = this.store.products()[0];

    this.draftNumber.set(nextCode);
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
    if (!this.perms.can('purchases.create') || this.isSaving()) return;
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

    this.isSaving.set(true);
    this.store
      .createPurchase(payload, this.draftPaymentMethod())
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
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
      title: 'حذف أمر الشراء وعكس قيوده',
      message: `هل أنت متأكد من حذف أمر الشراء "${po.purchaseNumber}"؟ سيتم عكس أثره المخزني والمالي على المورد والخزينة تلقائياً.`,
      confirmText: 'حذف وعكس الأثر',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deletePurchase(po.id).subscribe({
      next: () => this.toast.success('تم حذف أمر الشراء'),
    });
  }
}
