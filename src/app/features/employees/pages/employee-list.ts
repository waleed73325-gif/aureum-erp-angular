import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Employee, EmployeeStatus } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-employee-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  template: `
    <div class="erp-page">
      <div class="page-header">
        <div class="page-title-group">
          <h1>الموارد البشرية وشؤون الموظفين</h1>
          <p>إدارة الكادر الوظيفي، الأقسام، الرواتب الشهرية، وصرف الرواتب المباشر من الخزينة</p>
        </div>

        <div class="page-actions">
          @if (perms.can('employees.write')) {
            <button type="button" class="btn btn-gold" (click)="openAddDialog()">
              + إضافة موظف جديد
            </button>
          } @else {
            <span class="badge badge-gold">وضع مسير الرواتب وصرف المستحقات الشهرية</span>
          }
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-info">
            <span class="stat-label">إجمالي الكادر الوظيفي</span>
            <strong class="stat-value">{{ store.employees().length }} موظفين</strong>
            <span class="stat-sub">في كافة الأقسام الإدارية</span>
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
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-emerald">
          <div class="stat-info">
            <span class="stat-label">على رأس العمل</span>
            <strong class="stat-value">{{ activeEmployeesCount() }} موظف</strong>
            <span class="stat-sub">في إجازة حالياً: {{ onLeaveCount() }}</span>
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
            <span class="stat-label">إجمالي مسير الرواتب الشهري</span>
            <strong class="stat-value"
              >{{ totalMonthlyPayroll() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">التزامات الرواتب الأساسية</span>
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
                placeholder="ابحث بالاسم، الرقم الوظيفي، القسم أو المسمى..."
                [value]="searchText()"
                (input)="searchText.set($any($event.target).value); currentPage.set(1)"
              />
            </div>

            <select
              class="filter-select"
              [value]="statusFilter()"
              (change)="statusFilter.set($any($event.target).value); currentPage.set(1)"
            >
              <option value="ALL">جميع الحالات الوظيفية</option>
              <option value="Active">على رأس العمل</option>
              <option value="OnLeave">في إجازة</option>
              <option value="Inactive">منتهية خدماته</option>
            </select>
          </div>

          <span class="badge badge-gold">الموظفون: {{ filteredEmployees().length }}</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>الرقم الوظيفي</th>
                <th>الموظف والمسمى</th>
                <th>القسم</th>
                <th>التواصل</th>
                <th>تاريخ المباشرة</th>
                <th>الراتب الأساسي</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (emp of paginatedEmployees(); track emp.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ emp.employeeCode }}</span>
                  </td>
                  <td>
                    <span class="cell-primary">{{ emp.name }}</span>
                    <span class="cell-sub">{{ emp.position }}</span>
                  </td>
                  <td>
                    <span class="badge badge-gold">{{ emp.department }}</span>
                  </td>
                  <td>
                    <span>{{ emp.phone }}</span>
                    <span class="cell-sub">{{ emp.email }}</span>
                  </td>
                  <td>{{ emp.joinDate }}</td>
                  <td class="cell-money">
                    {{ emp.salary | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td>
                    @switch (emp.status) {
                      @case ('Active') {
                        <span class="badge badge-success">على رأس العمل</span>
                      }
                      @case ('OnLeave') {
                        <span class="badge badge-warning">في إجازة</span>
                      }
                      @default {
                        <span class="badge badge-neutral">موقوف</span>
                      }
                    }
                  </td>
                  <td>
                    <div class="row-actions">
                      @if (perms.can('employees.paySalary')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-emerald"
                          title="صرف راتب الموظف من الخزينة"
                          (click)="paySalary(emp)"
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
                            <line x1="12" y1="1" x2="12" y2="23" />
                            <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                          </svg>
                        </button>
                      }
                      @if (perms.can('employees.write')) {
                        <button
                          type="button"
                          class="btn-icon"
                          title="تعديل"
                          (click)="openEditDialog(emp)"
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
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                          </svg>
                        </button>
                      }
                      @if (perms.can('employees.delete')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          title="حذف"
                          (click)="confirmDelete(emp)"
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
                      <h3>لا يوجد موظفون مطابقون</h3>
                      <p>أضف موظفاً جديداً لبناء سجل الموارد البشرية.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [currentPage]="currentPage()"
          [totalItems]="filteredEmployees().length"
          [pageSize]="pageSize"
          (pageChange)="currentPage.set($event)"
        />
      </div>
    </div>

    <!-- Add / Edit Employee ShowDialog -->
    <app-modal
      [isOpen]="formModalOpen()"
      [title]="editingId() ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'"
      subtitle="البيانات الوظيفية والمالية وتاريخ المباشرة"
      size="md"
      (closed)="formModalOpen.set(false)"
    >
      <form [formGroup]="employeeForm" (ngSubmit)="saveEmployee()">
        <div class="form-grid">
          <div class="form-group">
            <label>الرقم الوظيفي</label>
            <input type="text" class="form-control" formControlName="employeeCode" />
          </div>
          <div class="form-group">
            <label>الحالة الوظيفية</label>
            <select class="form-control" formControlName="status">
              <option value="Active">على رأس العمل</option>
              <option value="OnLeave">في إجازة</option>
              <option value="Inactive">منتهية خدماته</option>
            </select>
          </div>
          <div class="form-group">
            <label>الاسم الكامل <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="name" />
          </div>
          <div class="form-group">
            <label>القسم / الإدارة <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="department"
              placeholder="مثال: الإدارة المالية"
            />
          </div>
          <div class="form-group">
            <label>المسمى الوظيفي <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="position"
              placeholder="مثال: محاسب أول"
            />
          </div>
          <div class="form-group">
            <label>الراتب الأساسي ({{ store.currency() }}) <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="salary" min="0" />
          </div>
          <div class="form-group">
            <label>رقم الجوال <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="phone" />
          </div>
          <div class="form-group">
            <label>البريد الوظيفي <span class="req">*</span></label>
            <input type="email" class="form-control" formControlName="email" />
          </div>
          <div class="form-group col-span-2">
            <label>تاريخ المباشرة</label>
            <input type="date" class="form-control" formControlName="joinDate" />
          </div>
        </div>
      </form>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="formModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="saveEmployee()">
          {{ editingId() ? 'حفظ التعديلات' : 'اعتماد الموظف' }}
        </button>
      </div>
    </app-modal>
  `,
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
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredEmployees().slice(start, start + this.pageSize);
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
    this.editingId.set(null);
    const idx = this.store.employees().length + 1;
    this.employeeForm.reset({
      employeeCode: `EMP-${String(idx).padStart(3, '0')}`,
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
    if (!emp.id) return;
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
    if (!this.perms.can('employees.write')) return;
    if (this.employeeForm.invalid) {
      this.employeeForm.markAllAsTouched();
      return;
    }
    const raw = this.employeeForm.getRawValue();
    const payload: Employee = { ...raw, salary: Number(raw.salary) };
    const id = this.editingId();

    if (id) {
      this.store.updateEmployee(id, payload).subscribe({
        next: () => {
          this.formModalOpen.set(false);
          this.toast.success('تم تحديث بيانات الموظف');
        },
      });
    } else {
      this.store.addEmployee(payload).subscribe({
        next: () => {
          this.formModalOpen.set(false);
          this.toast.success('تم تسجيل الموظف الجديد بنجاح');
        },
      });
    }
  }

  async paySalary(emp: Employee): Promise<void> {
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
        voucherNumber: `SAL-${Date.now().toString().slice(-5)}`,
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
