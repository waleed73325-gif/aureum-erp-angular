import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Customer, EntityStatus } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-customer-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  templateUrl: './customer-list.html',
  styleUrl: './customer-list.scss',
})
export class CustomerList {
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
  readonly selectedCustomer = signal<Customer | null>(null);
  readonly isSaving = signal<boolean>(false);

  readonly activeCount = computed(
    () => this.store.customers().filter((c) => c.status === 'Active').length,
  );

  readonly totalReceivables = computed(() =>
    this.store.customers().reduce((sum, c) => sum + Number(c.balance || 0), 0),
  );

  readonly filteredCustomers = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const status = this.statusFilter();

    return this.store.customers().filter((c) => {
      const matchesStatus = status === 'ALL' || c.status === status;
      const matchesQuery =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.company.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  });

  readonly paginatedCustomers = computed(() => {
    const list = this.filteredCustomers();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  readonly selectedCustomerInvoices = computed(() => {
    const cust = this.selectedCustomer();
    if (!cust) return [];
    return this.store
      .invoices()
      .filter((inv) => inv.customerId === cust.id || inv.customerName === cust.name);
  });

  readonly customerForm = this.fb.nonNullable.group({
    code: [''],
    name: ['', [Validators.required, Validators.minLength(2)]],
    company: ['', Validators.required],
    phone: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    city: ['الرياض', Validators.required],
    taxNumber: [''],
    status: ['Active' as EntityStatus, Validators.required],
    notes: [''],
  });

  readonly openingBalanceForm = this.fb.nonNullable.group({
    amount: [0, [Validators.required, Validators.min(0.01)]],
    reason: ['', [Validators.required, Validators.minLength(5)]],
    reference: [''],
  });

  onSearch(val: string): void {
    this.searchText.set(val);
    this.currentPage.set(1);
  }

  onStatusChange(val: string): void {
    this.statusFilter.set(val as 'ALL' | EntityStatus);
    this.currentPage.set(1);
  }

  openAddDialog(): void {
    if (!this.perms.can('customers.write')) return;
    this.editingId.set(null);
    const nextCode = nextSequenceCode(
      this.store.customers().map((c) => c.code),
      'CUS-',
      3,
      1,
    );
    this.customerForm.reset({
      code: nextCode,
      name: '',
      company: '',
      phone: '',
      email: '',
      city: 'الرياض',
      taxNumber: '',
      status: 'Active',
      notes: '',
    });
    this.formModalOpen.set(true);
  }

  openEditDialog(customer: Customer): void {
    if (!customer.id) return;
    this.editingId.set(customer.id);
    this.customerForm.setValue({
      code: customer.code || `CUS-001`,
      name: customer.name,
      company: customer.company,
      phone: customer.phone,
      email: customer.email,
      city: customer.city || 'الرياض',
      taxNumber: customer.taxNumber || '',
      status: customer.status,
      notes: customer.notes || '',
    });
    this.formModalOpen.set(true);
  }

  openOpeningBalanceDialog(customer: Customer): void {
    if (!customer.id || !this.perms.can('customers.openingBalance')) return;
    this.selectedCustomer.set(customer);
    this.openingBalanceForm.reset({
      amount: 0,
      reason: '',
      reference: `OB-${customer.code}`,
    });
    this.openingBalanceModalOpen.set(true);
  }

  submitOpeningBalance(): void {
    if (!this.perms.can('customers.openingBalance') || this.isSaving()) return;
    const cust = this.selectedCustomer();
    if (!cust?.id || this.openingBalanceForm.invalid) {
      this.openingBalanceForm.markAllAsTouched();
      return;
    }

    const raw = this.openingBalanceForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .recordCustomerOpeningBalance(cust.id, {
        amount: Number(raw.amount),
        reason: raw.reason.trim(),
        reference: raw.reference.trim() || undefined,
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: () => {
          this.openingBalanceModalOpen.set(false);
          this.toast.success(
            'تم اعتماد الرصيد الافتتاحي',
            `تم توثيق رصيد افتتاحي للعميل "${cust.name}" بقيمة ${raw.amount} ${this.store.currency()}`,
          );
        },
      });
  }

  openDetailsDialog(customer: Customer): void {
    this.selectedCustomer.set(customer);
    this.detailsModalOpen.set(true);
  }

  saveCustomer(): void {
    if (!this.perms.can('customers.write') || this.isSaving()) return;
    if (this.customerForm.invalid) {
      this.customerForm.markAllAsTouched();
      return;
    }

    const raw = this.customerForm.getRawValue();
    const id = this.editingId();
    this.isSaving.set(true);

    if (id) {
      this.store
        .updateCustomer(id, raw)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تم تحديث بيانات العميل', `تم حفظ التعديلات للعميل "${raw.name}"`);
          },
        });
    } else {
      this.store
        .addCustomer({
          ...raw,
          createdAt: new Date().toISOString().slice(0, 10),
        })
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تمت إضافة العميل بنجاح', `تم تسجيل "${raw.name}" في النظام`);
          },
        });
    }
  }

  async confirmDelete(customer: Customer): Promise<void> {
    if (!customer.id || !this.perms.can('customers.delete')) return;

    const confirmed = await this.dialog.confirm({
      title: 'تأكيد حذف العميل',
      message: `هل أنت متأكد من حذف العميل "${customer.name}" (${customer.company})؟ لا يمكن التراجع عن هذا الإجراء.`,
      confirmText: 'نعم، حذف العميل',
      cancelText: 'تراجع',
      variant: 'danger',
    });

    if (!confirmed) return;

    this.store.deleteCustomer(customer.id).subscribe({
      next: () => {
        this.toast.success('تم حذف العميل', `تمت إزالة سجل "${customer.name}" بنجاح`);
      },
    });
  }
}
