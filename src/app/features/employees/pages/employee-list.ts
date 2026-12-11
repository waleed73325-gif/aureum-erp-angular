import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { Employee, EmployeeStatus } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { generateVoucherNumber, nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-employee-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  templateUrl: './employee-list.html',
  styleUrl: './employee-list.scss',
})
export class EmployeeList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly statusFilter = signal<'ALL' | EmployeeStatus>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly formModalOpen = signal<boolean>(false);
  readonly editingId = signal<string | null>(null);
  readonly isSaving = signal<boolean>(false);

  readonly activeEmployeesCount = computed(
    () => this.store.employees().filter((e) => e.status === 'Active').length,
  );

  readonly onLeaveCount = computed(
    () => this.store.employees().filter((e) => e.status === 'OnLeave').length,
  );

  readonly totalMonthlyPayroll = computed(() =>
    this.store
      .employees()
      .filter((e) => e.status !== 'Inactive')
      .reduce((sum, e) => sum + Number(e.salary || 0), 0),
  );

  readonly filteredEmployees = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const st = this.statusFilter();
    return this.store.employees().filter((e) => {
      const matchSt = st === 'ALL' || e.status === st;
      const matchQ =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.employeeCode.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q);
      return matchSt && matchQ;
    });
  });

  readonly paginatedEmployees = computed(() => {
    const list = this.filteredEmployees();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  readonly employeeForm = this.fb.nonNullable.group({
    employeeCode: ['', Validators.required],
    name: ['', Validators.required],
    department: ['', Validators.required],
    position: ['', Validators.required],
    phone: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    salary: [5000, [Validators.required, Validators.min(0)]],
    joinDate: [new Date().toISOString().slice(0, 10), Validators.required],
    status: ['Active' as EmployeeStatus],
  });

  openAddDialog(): void {
    if (!this.perms.can('employees.write')) return;
    this.editingId.set(null);
    const nextCode = nextSequenceCode(
      this.store.employees().map((e) => e.employeeCode),
      'EMP-',
      3,
      1,
    );
    this.employeeForm.reset({
      employeeCode: nextCode,
      name: '',
      department: '',
      position: '',
      phone: '',
      email: '',
      salary: 6000,
      joinDate: new Date().toISOString().slice(0, 10),
      status: 'Active',
    });
    this.formModalOpen.set(true);
  }

  openEditDialog(emp: Employee): void {
    if (!emp.id || !this.perms.can('employees.write')) return;
    this.editingId.set(emp.id);
    this.employeeForm.setValue({
      employeeCode: emp.employeeCode,
      name: emp.name,
      department: emp.department,
      position: emp.position,
      phone: emp.phone,
      email: emp.email,
      salary: Number(emp.salary),
      joinDate: emp.joinDate,
      status: emp.status,
    });
    this.formModalOpen.set(true);
  }

  saveEmployee(): void {
    if (!this.perms.can('employees.write') || this.isSaving()) return;
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      return;
    }
    const raw = this.employeeForm.getRawValue();
    const payload: Employee = { ...raw, salary: Number(raw.salary) };
    const id = this.editingId();
    this.isSaving.set(true);

    if (id) {
      this.store
        .updateEmployee(id, payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تم تحديث بيانات الموظف');
          },
        });
    } else {
      this.store
        .addEmployee(payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.formModalOpen.set(false);
            this.toast.success('تم تسجيل الموظف الجديد بنجاح');
          },
        });
    }
  }

  async paySalary(emp: Employee): Promise<void> {
    if (!this.perms.can('employees.paySalary')) return;
    const ok = await this.dialog.confirm({
      title: 'اعتماد صرف راتب شهري',
      message: `هل تريد صرف راتب الموظف "${emp.name}" بمبلغ ${emp.salary} ${this.store.currency()} وقيده تلقائياً كسند صرف في الخزينة؟`,
      confirmText: 'اعتماد وصرف الراتب',
      cancelText: 'إلغاء',
      variant: 'gold',
    });
    if (!ok) return;

    this.store
      .addTransaction({
        voucherNumber: generateVoucherNumber(
          this.store.transactions().map((t) => t.voucherNumber),
          'SAL-2026-',
        ),
        type: 'Expense',
        category: 'رواتب وأجور',
        amount: Number(emp.salary),
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: 'تحويل بنكي',
        partyName: emp.name,
        reference: emp.employeeCode,
        description: `صرف الراتب الشهري للموظف ${emp.name} (${emp.position})`,
      })
      .subscribe({
        next: () => {
          this.toast.success('تم صرف الراتب بنجاح', 'تم قيد العملية في سجل الخزينة والمصروفات');
        },
      });
  }

  async confirmDelete(emp: Employee): Promise<void> {
    if (!emp.id || !this.perms.can('employees.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'حذف سجل الموظف',
      message: `هل أنت متأكد من حذف سجل الموظف "${emp.name}"؟`,
      confirmText: 'حذف',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteEmployee(emp.id).subscribe({
      next: () => this.toast.success('تم حذف سجل الموظف'),
    });
  }
}
