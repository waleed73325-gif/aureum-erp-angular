import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  Invoice,
  InvoiceItem,
  InvoiceStatus,
  PaymentMethod,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-invoice-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, FormsModule, ModalDialog, Pagination],
  templateUrl: './invoice-list.html',
  styleUrl: './invoice-list.scss',
})
export class InvoiceList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly statusFilter = signal<'ALL' | InvoiceStatus>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly createModalOpen = signal<boolean>(false);
  readonly previewModalOpen = signal<boolean>(false);
  readonly paymentModalOpen = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);

  readonly selectedInvoice = signal<Invoice | null>(null);

  /* Draft Invoice Signals for Reactive Live Totals */
  readonly draftNumber = signal<string>('');
  readonly draftCustomerId = signal<string>('');
  readonly draftDate = signal<string>(new Date().toISOString().slice(0, 10));
  readonly draftDueDate = signal<string>(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  );
  readonly draftDiscount = signal<number>(0);
  readonly draftPaidAmount = signal<number>(0);
  readonly draftPaymentMethod = signal<PaymentMethod>('تحويل بنكي');
  readonly draftNotes = signal<string>('');
  readonly draftItems = signal<InvoiceItem[]>([]);

  /* Payment Recording Signals */
  readonly payAmount = signal<number>(0);
  readonly payMethod = signal<PaymentMethod>('تحويل بنكي');

  readonly totalCollected = computed(() =>
    this.store
      .invoices()
      .filter((i) => i.status !== 'Cancelled')
      .reduce((sum, i) => sum + Number(i.paidAmount || 0), 0),
  );

  readonly totalOutstanding = computed(() =>
    Math.max(0, this.store.totalSalesRevenue() - this.totalCollected()),
  );

  readonly filteredInvoices = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const st = this.statusFilter();

    return this.store.invoices().filter((inv) => {
      const matchSt = st === 'ALL' || inv.status === st;
      const matchQ =
        !q ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  });

  readonly paginatedInvoices = computed(() => {
    const list = this.filteredInvoices();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  /* Computed Totals for Draft Invoice */
  readonly draftSubtotal = computed(() =>
    this.draftItems().reduce((sum, item) => sum + Number(item.total || 0), 0),
  );

  readonly draftTaxAmount = computed(() => {
    const taxable = Math.max(0, this.draftSubtotal() - Number(this.draftDiscount() || 0));
    const rate = Number(this.store.settings().vatRate || 15);
    return Math.round(taxable * (rate / 100) * 100) / 100;
  });

  readonly draftGrandTotal = computed(() => {
    const taxable = Math.max(0, this.draftSubtotal() - Number(this.draftDiscount() || 0));
    return Math.round((taxable + this.draftTaxAmount()) * 100) / 100;
  });

  openCreateDialog(): void {
    if (!this.perms.can('invoices.create')) return;
    const prefix = this.store.settings().invoicePrefix || 'INV-2026-';
    const nextCode = nextSequenceCode(
      this.store.invoices().map((i) => i.invoiceNumber),
      prefix,
      3,
      1,
    );
    const firstCust = this.store.customers()[0];
    const firstProd = this.store.products()[0];

    this.draftNumber.set(nextCode);
    this.draftCustomerId.set(firstCust?.id || '');
    this.draftDate.set(new Date().toISOString().slice(0, 10));
    this.draftDueDate.set(new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10));
    this.draftDiscount.set(0);
    this.draftPaymentMethod.set('تحويل بنكي');
    this.draftNotes.set('');

    if (firstProd?.id) {
      this.draftItems.set([
        {
          productId: firstProd.id,
          productName: firstProd.name,
          sku: firstProd.sku,
          quantity: 1,
          unitPrice: firstProd.sellingPrice,
          total: firstProd.sellingPrice,
        },
      ]);
      const initialTotal =
        Math.round(
          firstProd.sellingPrice * (1 + (this.store.settings().vatRate || 15) / 100) * 100,
        ) / 100;
      this.draftPaidAmount.set(initialTotal);
    } else {
      this.draftItems.set([]);
      this.draftPaidAmount.set(0);
    }

    this.createModalOpen.set(true);
  }

  addDraftLine(): void {
    const prod = this.store.products()[0];
    if (!prod?.id) return;

    this.draftItems.update((items) => [
      ...items,
      {
        productId: prod.id!,
        productName: prod.name,
        sku: prod.sku,
        quantity: 1,
        unitPrice: prod.sellingPrice,
        total: prod.sellingPrice,
      },
    ]);
  }

  removeDraftLine(index: number): void {
    this.draftItems.update((items) => items.filter((_, i) => i !== index));
  }

  onProductSelect(index: number, productId: string): void {
    const prod = this.store.products().find((p) => p.id === productId);
    if (!prod) return;

    this.draftItems.update((items) =>
      items.map((item, idx) =>
        idx === index
          ? {
              productId: prod.id!,
              productName: prod.name,
              sku: prod.sku,
              quantity: 1,
              unitPrice: prod.sellingPrice,
              total: prod.sellingPrice,
            }
          : item,
      ),
    );
  }

  onLineQtyOrPriceChange(index: number, qty: number, unitPrice: number): void {
    const cleanQty = Math.max(1, Number(qty || 1));
    const cleanPrice = Math.max(0, Number(unitPrice || 0));

    this.draftItems.update((items) =>
      items.map((item, idx) =>
        idx === index
          ? {
              ...item,
              quantity: cleanQty,
              unitPrice: cleanPrice,
              total: Math.round(cleanQty * cleanPrice * 100) / 100,
            }
          : item,
      ),
    );
  }

  fillFullPaid(): void {
    this.draftPaidAmount.set(this.draftGrandTotal());
  }

  async submitInvoice(): Promise<void> {
    if (!this.perms.can('invoices.create') || this.isSaving()) return;
    if (!this.draftCustomerId() || this.draftItems().length === 0) {
      await this.dialog.alert(
        'بيانات الفاتورة غير مكتملة',
        'يرجى اختيار العميل وإضافة صنف واحد على الأقل إلى بنود الفاتورة.',
        'warning',
      );
      return;
    }

    const stockCheck = this.store.validateInvoiceStock(this.draftItems());
    if (!stockCheck.valid) {
      await this.dialog.alert(
        'الكمية المطلوبة غير متوفرة',
        stockCheck.errors.join(' | '),
        'warning',
      );
      return;
    }

    const customer = this.store.customers().find((c) => c.id === this.draftCustomerId());
    const grandTotal = this.draftGrandTotal();
    const paid = Math.min(grandTotal, Math.max(0, Number(this.draftPaidAmount() || 0)));

    let status: InvoiceStatus = 'Pending';
    if (paid >= grandTotal && grandTotal > 0) status = 'Paid';
    else if (paid > 0) status = 'Partial';

    const payload: Invoice = {
      invoiceNumber: this.draftNumber(),
      customerId: this.draftCustomerId(),
      customerName: customer?.name || 'عميل نقدي',
      date: this.draftDate(),
      dueDate: this.draftDueDate(),
      items: this.draftItems(),
      subtotal: this.draftSubtotal(),
      discount: Number(this.draftDiscount() || 0),
      taxRate: Number(this.store.settings().vatRate || 15),
      taxAmount: this.draftTaxAmount(),
      totalAmount: grandTotal,
      paidAmount: paid,
      status,
      notes: this.draftNotes(),
    };

    this.isSaving.set(true);
    this.store
      .createInvoice(payload, this.draftPaymentMethod())
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (created) => {
          this.createModalOpen.set(false);
          this.toast.success(
            'تم إصدار الفاتورة بنجاح',
            `تم خصم الكميات من المخزون وتحديث الخزينة للفاتورة ${created.invoiceNumber}`,
          );
        },
      });
  }

  openPreview(invoice: Invoice): void {
    this.selectedInvoice.set(invoice);
    this.previewModalOpen.set(true);
  }

  printCurrentInvoice(): void {
    window.print();
  }

  openPaymentDialog(invoice: Invoice): void {
    this.selectedInvoice.set(invoice);
    const remaining = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount));
    this.payAmount.set(remaining);
    this.payMethod.set('تحويل بنكي');
    this.paymentModalOpen.set(true);
  }

  confirmRecordPayment(): void {
    if (!this.perms.can('invoices.collect') || this.isSaving()) return;
    const inv = this.selectedInvoice();
    const remaining = inv ? Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)) : 0;
    const amt = Math.min(remaining, Number(this.payAmount() || 0));
    if (!inv?.id || amt <= 0) return;

    this.isSaving.set(true);
    this.store
      .recordInvoicePayment(inv, amt, this.payMethod())
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.paymentModalOpen.set(false);
          this.toast.success(
            'تم تسجيل الدفعة وسند القبض',
            `تم تحصيل ${amt} ${this.store.currency()} بنجاح`,
          );
        },
      });
  }

  async confirmDelete(invoice: Invoice): Promise<void> {
    if (!invoice.id || !this.perms.can('invoices.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'تأكيد حذف الفاتورة وعكس قيودها',
      message: `هل أنت متأكد من حذف الفاتورة رقم "${invoice.invoiceNumber}" الخاصة بالعميل "${invoice.customerName}"؟ سيتم استرجاع الكميات للمخزون وعكس ذمة العميل وسندات القبض المرتبطة تلقائياً.`,
      confirmText: 'حذف الفاتورة وعكس الأثر',
      cancelText: 'تراجع',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteInvoice(invoice.id).subscribe({
      next: () => this.toast.success('تم حذف الفاتورة بنجاح'),
    });
  }
}
