import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  FinancialTransaction,
  PaymentMethod,
  TransactionType,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { generateVoucherNumber } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-finance-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  templateUrl: './finance-list.html',
  styleUrl: './finance-list.scss',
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
  readonly isSaving = signal<boolean>(false);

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
    const list = this.filteredTransactions();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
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
    if (!this.perms.can('finance.write')) return;
    const nextVoucher = generateVoucherNumber(
      this.store.transactions().map((t) => t.voucherNumber),
    );
    this.voucherForm.reset({
      voucherNumber: nextVoucher,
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
    if (!this.perms.can('finance.write') || this.isSaving()) return;
    if (this.voucherForm.invalid) {
      this.voucherForm.markAllAsTouched();
      return;
    }
    const raw = this.voucherForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .addTransaction({
        ...raw,
        amount: Number(raw.amount),
      })
      .pipe(finalize(() => this.isSaving.set(false)))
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
