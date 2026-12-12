import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { EntityStatus, Supplier } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  templateUrl: './supplier-list.html',
  styleUrl: './supplier-list.scss',
})
export class SupplierList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly statusFilter = signal<'ALL' | EntityStatus>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly formModalOpen = signal<boolean>(false);
  readonly detailsModalOpen = signal<boolean>(false);
  readonly openingBalanceModalOpen = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly selectedSupplier = signal<Supplier | null>(null);
  readonly isSaving = signal<boolean>(false);

  readonly activeSuppliersCount = computed(
    () => this.store.suppliers().filter((s) => s.status === 'Active').length,
  );

  readonly totalPayables = computed(() =>
    this.store.suppliers().reduce((sum, s) => sum + Number(s.balance || 0), 0),
  );

  readonly filteredSuppliers = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const st = this.statusFilter();
    return this.store.suppliers().filter((s) => {
      const matchSt = st === 'ALL' || s.status === st;
      const matchQ =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.contactPerson.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  });

  readonly paginatedSuppliers = computed(() => {
    const list = this.filteredSuppliers();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  readonly supplierPurchases = computed(() => {
    const sup = this.selectedSupplier();
    if (!sup) return [];
    return this.store
      .purchases()
      .filter((p) => p.supplierId === sup.id || p.supplierName === sup.name);
  });

  readonly supplierForm = this.fb.nonNullable.group({
    code: [''],
    name: ['', Validators.required],
    contactPerson: ['', Validators.required],
    company: [''],
    category: ['', Validators.required],
    city: ['الرياض', Validators.required],
    phone: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    status: ['Active' as EntityStatus],
  });

  readonly openingBalanceForm = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    reason: ['', [Validators.required, Validators.minLength(5)]],
    reference: [''],
  });

  openAddDialog(): void {
    if (!this.perms.can('suppliers.write')) return;
    this.editingId.set(null);
    const nextCode = nextSequenceCode(
      this.store.suppliers().map((s) => s.code),
      'SUP-',
      3,
      1,
    );
    this.supplierForm.reset({
      code: nextCode,
      name: '',
      contactPerson: '',
      company: '',
      category: '',
      city: 'الرياض',
      phone: '',
      email: '',
      status: 'Active',
    });
    this.formModalOpen.set(true);
  }

  openEditDialog(sup: Supplier): void {
    if (!sup.id || !this.perms.can('suppliers.write')) return;
    this.editingId.set(sup.id);
    this.supplierForm.setValue({
      code: sup.code,
      name: sup.name,
      contactPerson: sup.contactPerson,
      company: sup.company || sup.name,
      category: sup.category,
      city: sup.city,
      phone: sup.phone,
      email: sup.email,
      status: sup.status,
    });
    this.formModalOpen.set(true);
  }

  openOpeningBalanceDialog(sup: Supplier): void {
    if (!sup.id || !this.perms.can('suppliers.openingBalance')) return;
    this.selectedSupplier.set(sup);
    this.openingBalanceForm.reset({
      amount: 0,
      reason: '',
      reference: `SOB-${sup.code}`,
    });
    this.openingBalanceModalOpen.set(true);
  }

  submitOpeningBalance(): void {
    if (!this.perms.can('suppliers.openingBalance') || this.isSaving()) return;
    const sup = this.selectedSupplier();
    if (!sup?.id || this.openingBalanceForm.invalid) {
      this.openingBalanceForm.markAllAsTouched();
      return;
    }

    const raw = this.openingBalanceForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .recordSupplierOpeningBalance(sup.id, {
        amount: Number(raw.amount),
        reason: raw.reason.trim(),
        reference: raw.reference.trim() || undefined,
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.openingBalanceModalOpen.set(false);
          this.toast.success(
            'تم اعتماد الرصيد الافتتاحي للمورد',
            `تم توثيق رصيد دائن بقيمة ${raw.amount} ${this.store.currency()}`,
          );
        },
      });
  }

  viewSupplier(sup: Supplier): void {
    this.selectedSupplier.set(sup);
    this.detailsModalOpen.set(true);
  }

  saveSupplier(): void {
    if (!this.perms.can('suppliers.write') || this.isSaving()) return;
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }
    const raw = this.supplierForm.getRawValue();
    const payload = { ...raw, company: raw.company || raw.name };
    const id = this.editingId();
    this.isSaving.set(true);

    if (id) {
      this.store
        .updateSupplier(id, payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تم تحديث بيانات المورد بنجاح');
          },
        });
    } else {
      this.store
        .addSupplier(payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تمت إضافة المورد الجديد بنجاح');
          },
        });
    }
  }

  async confirmDelete(sup: Supplier): Promise<void> {
    if (!sup.id || !this.perms.can('suppliers.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'تأكيد حذف المورد',
      message: `هل أنت متأكد من حذف المورد "${sup.name}"؟`,
      confirmText: 'حذف المورد',
      cancelText: 'إلغاء',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteSupplier(sup.id).subscribe({
      next: () => this.toast.success('تم حذف المورد بنجاح'),
    });
  }
}
