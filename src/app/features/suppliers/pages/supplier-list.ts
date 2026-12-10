import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EntityStatus, Supplier } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-supplier-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  template: `
    <div class="erp-page">
      <div class="page-header">
        <div class="page-title-group">
          <h1>إدارة الموردين</h1>
          <p>متابعة الشركات المورّدة، جهات الاتصال، وأرصدة الذمم الدائنة وأوامر التوريد</p>
        </div>

        <div class="page-actions">
          @if (perms.can('suppliers.write')) {
            <button type="button" class="btn btn-gold" (click)="openAddDialog()">
              + إضافة مورد جديد
            </button>
          } @else {
            <span class="badge badge-gold">وضع مراجعة حسابات الموردين (عرض فقط)</span>
          }
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-info">
            <span class="stat-label">إجمالي الموردين</span>
            <strong class="stat-value">{{ store.suppliers().length }}</strong>
            <span class="stat-sub">شركاء التوريد المعتمدون</span>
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
              <rect x="1" y="3" width="15" height="13" />
              <polygon points="16 8 20 8 23 11 23 16 16 16 16 8" />
              <circle cx="5.5" cy="18.5" r="2.5" />
              <circle cx="18.5" cy="18.5" r="2.5" />
            </svg>
          </div>
        </div>

        <div class="stat-card stat-emerald">
          <div class="stat-info">
            <span class="stat-label">الموردون النشطون</span>
            <strong class="stat-value">{{ activeSuppliersCount() }}</strong>
            <span class="stat-sub">جاهزون لاستقبال أوامر الشراء</span>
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

        <div class="stat-card stat-ruby">
          <div class="stat-info">
            <span class="stat-label">إجمالي مستحقات الموردين</span>
            <strong class="stat-value"
              >{{ totalPayables() | number: '1.0-2' }} {{ store.currency() }}</strong
            >
            <span class="stat-sub">ذمم دائنة مستحقة السداد</span>
          </div>
          <div class="stat-icon icon-ruby">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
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
                placeholder="ابحث باسم المورد، مسؤول التواصل، التصنيف..."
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
              <option value="Active">نشط</option>
              <option value="Inactive">غير نشط</option>
            </select>
          </div>

          <span class="badge badge-gold">عدد الموردين: {{ filteredSuppliers().length }}</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>الكود</th>
                <th>المورد ومسؤول التواصل</th>
                <th>مجال التوريد</th>
                <th>الهاتف والبريد</th>
                <th>المدينة</th>
                <th>الرصيد المستحق له</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (sup of paginatedSuppliers(); track sup.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ sup.code }}</span>
                  </td>
                  <td>
                    <span class="cell-primary">{{ sup.name }}</span>
                    <span class="cell-sub">المسؤول: {{ sup.contactPerson }}</span>
                  </td>
                  <td>
                    <span class="badge badge-gold">{{ sup.category }}</span>
                  </td>
                  <td>
                    <span>{{ sup.phone }}</span>
                    <span class="cell-sub">{{ sup.email }}</span>
                  </td>
                  <td>{{ sup.city }}</td>
                  <td class="cell-money">
                    {{ sup.balance | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td>
                    @if (sup.status === 'Active') {
                      <span class="badge badge-success">نشط</span>
                    } @else {
                      <span class="badge badge-neutral">غير نشط</span>
                    }
                  </td>
                  <td>
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn-icon"
                        title="عرض السجل"
                        (click)="viewSupplier(sup)"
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
                      @if (perms.can('suppliers.write')) {
                        <button
                          type="button"
                          class="btn-icon"
                          title="تعديل"
                          (click)="openEditDialog(sup)"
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
                      @if (perms.can('suppliers.delete')) {
                        <button
                          type="button"
                          class="btn-icon btn-icon-danger"
                          title="حذف"
                          (click)="confirmDelete(sup)"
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
                      <h3>لا توجد سجلات موردين</h3>
                      <p>أضف أول مورد للبدء بإصدار أوامر الشراء والتوريد المخزني.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [currentPage]="currentPage()"
          [totalItems]="filteredSuppliers().length"
          [pageSize]="pageSize"
          (pageChange)="currentPage.set($event)"
        />
      </div>
    </div>

    <!-- Add/Edit Supplier ShowDialog -->
    <app-modal
      [isOpen]="formModalOpen()"
      [title]="editingId() ? 'تعديل بيانات المورد' : 'إضافة مورد جديد'"
      subtitle="بيانات المنشأة الموردة ومسؤول المبيعات والتصنيف"
      size="md"
      (closed)="formModalOpen.set(false)"
    >
      <form [formGroup]="supplierForm" (ngSubmit)="saveSupplier()">
        <div class="form-grid">
          <div class="form-group">
            <label>كود المورد</label>
            <input type="text" class="form-control" formControlName="code" />
          </div>
          <div class="form-group">
            <label>الحالة</label>
            <select class="form-control" formControlName="status">
              <option value="Active">نشط</option>
              <option value="Inactive">غير نشط</option>
            </select>
          </div>
          <div class="form-group">
            <label>اسم المورد / المنشأة <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="name"
              placeholder="مثال: شركة الأفق التقني"
            />
          </div>
          <div class="form-group">
            <label>اسم مسؤول التواصل <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="contactPerson"
              placeholder="اسم المندوب أو المدير"
            />
          </div>
          <div class="form-group">
            <label>تصنيف التوريد <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="category"
              placeholder="مثال: أجهزة وشبكات"
            />
          </div>
          <div class="form-group">
            <label>المدينة <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="city" />
          </div>
          <div class="form-group">
            <label>رقم الهاتف <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="phone" />
          </div>
          <div class="form-group">
            <label>البريد الإلكتروني <span class="req">*</span></label>
            <input type="email" class="form-control" formControlName="email" />
          </div>
          <div class="form-group col-span-2">
            <label>الرصيد المستحق للمورد ({{ store.currency() }})</label>
            <input type="number" class="form-control" formControlName="balance" min="0" />
          </div>
        </div>
      </form>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="formModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="saveSupplier()">
          {{ editingId() ? 'حفظ التعديلات' : 'إضافة المورد' }}
        </button>
      </div>
    </app-modal>

    <!-- View Supplier Purchases ShowDialog -->
    <app-modal
      [isOpen]="detailsModalOpen()"
      title="بطاقة المورد وسجل التوريدات"
      [subtitle]="selectedSupplier()?.name || ''"
      size="lg"
      (closed)="detailsModalOpen.set(false)"
    >
      @if (selectedSupplier(); as sup) {
        <div
          style="background: var(--gold-50); border: 1px solid var(--gold-200); border-radius: 12px; padding: 14px 18px; margin-bottom: 16px; display:flex; justify-content:space-between; align-items:center;"
        >
          <div>
            <strong>{{ sup.name }} ({{ sup.code }})</strong>
            <div style="font-size:12.5px; color:var(--text-secondary); margin-top:4px;">
              المسؤول: {{ sup.contactPerson }} | هاتف: {{ sup.phone }} | المدينة: {{ sup.city }}
            </div>
          </div>
          <span class="badge badge-gold"
            >الرصيد: {{ sup.balance | number: '1.0-2' }} {{ store.currency() }}</span
          >
        </div>

        <div class="section-divider">
          <span>أوامر الشراء المرتبطة بالمورد ({{ supplierPurchases().length }})</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>رقم أمر الشراء</th>
                <th>التاريخ</th>
                <th>الإجمالي</th>
                <th>المدفوع</th>
                <th>الحالة</th>
              </tr>
            </thead>
            <tbody>
              @for (po of supplierPurchases(); track po.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ po.purchaseNumber }}</span>
                  </td>
                  <td>{{ po.date }}</td>
                  <td class="cell-money">
                    {{ po.totalAmount | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td class="cell-money">
                    {{ po.paidAmount | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td>
                    @if (po.status === 'Received') {
                      <span class="badge badge-success">مستلم بالمخزن</span>
                    } @else {
                      <span class="badge badge-warning">قيد التوريد</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" style="text-align:center; padding: 20px;">
                    لا توجد أوامر شراء مسجلة لهذا المورد.
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }

      <div modal-footer>
        <button type="button" class="btn btn-gold" (click)="detailsModalOpen.set(false)">
          إغلاق
        </button>
      </div>
    </app-modal>
  `,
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
  readonly editingId = signal<string | null>(null);
  readonly selectedSupplier = signal<Supplier | null>(null);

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
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredSuppliers().slice(start, start + this.pageSize);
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
    balance: [0],
    status: ['Active' as EntityStatus],
  });

  openAddDialog(): void {
    this.editingId.set(null);
    const idx = this.store.suppliers().length + 1;
    this.supplierForm.reset({
      code: `SUP-${String(idx).padStart(3, '0')}`,
      name: '',
      contactPerson: '',
      company: '',
      category: '',
      city: 'الرياض',
      phone: '',
      email: '',
      balance: 0,
      status: 'Active',
    });
    this.formModalOpen.set(true);
  }

  openEditDialog(sup: Supplier): void {
    if (!sup.id) return;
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
      balance: Number(sup.balance || 0),
      status: sup.status,
    });
    this.formModalOpen.set(true);
  }

  viewSupplier(sup: Supplier): void {
    this.selectedSupplier.set(sup);
    this.detailsModalOpen.set(true);
  }

  saveSupplier(): void {
    if (!this.perms.can('suppliers.write')) return;
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }
    const raw = this.supplierForm.getRawValue();
    const payload: Supplier = { ...raw, company: raw.company || raw.name };
    const id = this.editingId();

    if (id) {
      this.store.updateSupplier(id, payload).subscribe({
        next: () => {
          this.formModalOpen.set(false);
          this.toast.success('تم تحديث بيانات المورد بنجاح');
        },
      });
    } else {
      this.store.addSupplier(payload).subscribe({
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
