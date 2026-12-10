import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Category, EntityStatus, Product } from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-inventory-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  template: `
    <div class="erp-page">
      <div class="page-header">
        <div class="page-title-group">
          <h1>
            {{
              perms.can('inventory.write')
                ? 'المنتجات وإدارة المخزون'
                : 'دليل المنتجات والكميات المتاحة'
            }}
          </h1>
          <p>
            {{
              perms.can('inventory.write')
                ? 'متابعة الأصناف، الأكواد (SKU)، أسعار التكلفة والبيع، وحركات الجرد والتصنيفات'
                : 'استعلام فوري عن توفر الأصناف في المستودع وأسعار البيع المعتمدة'
            }}
          </p>
        </div>

        <div class="page-actions">
          @if (perms.can('inventory.write')) {
            <button type="button" class="btn btn-outline" (click)="categoryModalOpen.set(true)">
              إدارة التصنيفات ({{ store.categories().length }})
            </button>
            <button type="button" class="btn btn-gold" (click)="openAddProduct()">
              + إضافة صنف جديد
            </button>
          } @else {
            <span class="badge badge-gold">وضع الاستعلام والمراجعة (للعرض فقط)</span>
          }
        </div>
      </div>

      <!-- Role-Scoped KPI Cards -->
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-info">
            <span class="stat-label">إجمالي الأصناف</span>
            <strong class="stat-value">{{ store.products().length }} صنف</strong>
            <span class="stat-sub">ضمن {{ store.categories().length }} تصنيفات مخزنية</span>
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
              <path
                d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
              />
            </svg>
          </div>
        </div>

        @if (perms.can('inventory.viewCost')) {
          <div class="stat-card stat-obsidian">
            <div class="stat-info">
              <span class="stat-label">تقييم المخزون (بسعر التكلفة)</span>
              <strong class="stat-value"
                >{{ store.inventoryValuation() | number: '1.0-0' }} {{ store.currency() }}</strong
              >
              <span class="stat-sub">إجمالي الوحدات: {{ totalUnitsCount() }} وحدة</span>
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
                <rect x="2" y="7" width="20" height="14" rx="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
          </div>
        }

        <div class="stat-card stat-emerald">
          <div class="stat-info">
            <span class="stat-label">القيمة البيعية للمتوفر</span>
            <strong class="stat-value"
              >{{ expectedRetailValue() | number: '1.0-0' }} {{ store.currency() }}</strong
            >
            @if (perms.can('inventory.viewCost')) {
              <span class="stat-sub"
                >هامش ربح متوقع:
                {{ expectedRetailValue() - store.inventoryValuation() | number: '1.0-0' }}
                {{ store.currency() }}</span
              >
            } @else {
              <span class="stat-sub">إجمالي الوحدات الجاهزة: {{ totalUnitsCount() }} وحدة</span>
            }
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
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
              <polyline points="17 6 23 6 23 12" />
            </svg>
          </div>
        </div>

        <div class="stat-card" [class.stat-ruby]="store.lowStockProducts().length > 0">
          <div class="stat-info">
            <span class="stat-label">أصناف تحت حد الطلب</span>
            <strong class="stat-value">{{ store.lowStockProducts().length }} أصناف</strong>
            <span class="stat-sub">تنبيه انخفاض الكمية</span>
          </div>
          <div class="stat-icon" [class.icon-ruby]="store.lowStockProducts().length > 0">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <path
                d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
              />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
        </div>
      </div>

      <!-- Table Card -->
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
                placeholder="ابحث بكود الصنف SKU أو الاسم..."
                [value]="searchText()"
                (input)="searchText.set($any($event.target).value); currentPage.set(1)"
              />
            </div>

            <select
              class="filter-select"
              [value]="categoryFilter()"
              (change)="categoryFilter.set($any($event.target).value); currentPage.set(1)"
            >
              <option value="ALL">جميع التصنيفات</option>
              @for (cat of store.categories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>

            <select
              class="filter-select"
              [value]="stockFilter()"
              (change)="stockFilter.set($any($event.target).value); currentPage.set(1)"
            >
              <option value="ALL">كل مستويات المخزون</option>
              <option value="LOW">نواقص المخزون فقط</option>
              <option value="HEALTHY">متوفر بكمية آمنة</option>
            </select>
          </div>

          <span class="badge badge-gold">الأصناف المعروضة: {{ filteredProducts().length }}</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>كود SKU</th>
                <th>اسم الصنف والتصنيف</th>
                @if (perms.can('inventory.viewCost')) {
                  <th>سعر التكلفة</th>
                }
                <th>سعر البيع</th>
                <th>الكمية الحالية</th>
                <th>الوضع المخزني</th>
                @if (perms.can('inventory.write')) {
                  <th>الإجراءات</th>
                }
              </tr>
            </thead>
            <tbody>
              @for (prod of paginatedProducts(); track prod.id) {
                <tr>
                  <td>
                    <span class="cell-code">{{ prod.sku }}</span>
                  </td>
                  <td>
                    <span class="cell-primary">{{ prod.name }}</span>
                    <span class="cell-sub">{{ prod.categoryName }} — الوحدة: {{ prod.unit }}</span>
                  </td>
                  @if (perms.can('inventory.viewCost')) {
                    <td class="cell-money">
                      {{ prod.costPrice | number: '1.0-2' }} {{ store.currency() }}
                    </td>
                  }
                  <td class="cell-money">
                    {{ prod.sellingPrice | number: '1.0-2' }} {{ store.currency() }}
                  </td>
                  <td>
                    <strong>{{ prod.stock }}</strong> {{ prod.unit }}
                    <span class="cell-sub">الحد الأدنى: {{ prod.minStock }}</span>
                  </td>
                  <td>
                    @if (prod.stock === 0) {
                      <span class="badge badge-danger">نافد تماماً</span>
                    } @else if (prod.stock <= prod.minStock) {
                      <span class="badge badge-warning">منخفض (حد الطلب)</span>
                    } @else {
                      <span class="badge badge-success">متوفر</span>
                    }
                  </td>
                  @if (perms.can('inventory.write')) {
                    <td>
                      <div class="row-actions">
                        <button
                          type="button"
                          class="btn-icon btn-icon-emerald"
                          title="تسوية مخزنية سريعة (جرد / توريد / صرف)"
                          (click)="openStockAdjust(prod)"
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
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <line x1="5" y1="12" x2="19" y2="12" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          class="btn-icon"
                          title="تعديل بيانات الصنف"
                          (click)="openEditProduct(prod)"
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

                        @if (perms.can('inventory.delete')) {
                          <button
                            type="button"
                            class="btn-icon btn-icon-danger"
                            title="حذف الصنف"
                            (click)="confirmDeleteProduct(prod)"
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
                  }
                </tr>
              } @empty {
                <tr>
                  <td colspan="7">
                    <div class="empty-state">
                      <h3>لا توجد أصناف مطابقة</h3>
                      <p>جرّب تعديل الفلاتر أو البحث بكلمة أخرى.</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <app-pagination
          [currentPage]="currentPage()"
          [totalItems]="filteredProducts().length"
          [pageSize]="pageSize"
          (pageChange)="currentPage.set($event)"
        />
      </div>
    </div>

    <!-- ==================== 1. Add / Edit Product ShowDialog ==================== -->
    <app-modal
      [isOpen]="productModalOpen()"
      [title]="editingId() ? 'تعديل بطاقة الصنف المخزني' : 'إضافة صنف جديد للمخزون'"
      subtitle="أدخل بيانات الترميز والتسعير وحدود إعادة الطلب"
      size="md"
      (closed)="productModalOpen.set(false)"
    >
      <form [formGroup]="productForm" (ngSubmit)="saveProduct()">
        <div class="form-grid">
          <div class="form-group">
            <label>كود الصنف (SKU) <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="sku" />
          </div>

          <div class="form-group">
            <label>وحدة القياس <span class="req">*</span></label>
            <select class="form-control" formControlName="unit">
              <option value="قطعة">قطعة</option>
              <option value="جهاز">جهاز</option>
              <option value="وحدة">وحدة</option>
              <option value="كرتون">كرتون</option>
              <option value="حزمة">حزمة</option>
            </select>
          </div>

          <div class="form-group col-span-2">
            <label>اسم الصنف التفصيلي <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="name"
              placeholder="مثال: لابتوب أعمال معالج i7..."
            />
          </div>

          <div class="form-group">
            <label>التصنيف المخزني <span class="req">*</span></label>
            <select class="form-control" formControlName="categoryId">
              @for (cat of store.categories(); track cat.id) {
                <option [value]="cat.id">{{ cat.name }}</option>
              }
            </select>
          </div>

          <div class="form-group">
            <label>حالة الصنف</label>
            <select class="form-control" formControlName="status">
              <option value="Active">نشط (متاح للبيع والشراء)</option>
              <option value="Inactive">موقوف</option>
            </select>
          </div>

          <div class="form-group">
            <label>سعر التكلفة ({{ store.currency() }}) <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="costPrice" min="0" />
          </div>

          <div class="form-group">
            <label>سعر البيع ({{ store.currency() }}) <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="sellingPrice" min="0" />
          </div>

          <div class="form-group">
            <label>الكمية الحالية بالمخزن <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="stock" min="0" />
          </div>

          <div class="form-group">
            <label>الحد الأدنى للتنبيه (إعادة الطلب) <span class="req">*</span></label>
            <input type="number" class="form-control" formControlName="minStock" min="0" />
          </div>
        </div>
      </form>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="productModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="saveProduct()">
          {{ editingId() ? 'حفظ التعديلات' : 'إضافة الصنف للمستودع' }}
        </button>
      </div>
    </app-modal>

    <!-- ==================== 2. Quick Stock Adjustment ShowDialog ==================== -->
    <app-modal
      [isOpen]="adjustModalOpen()"
      title="تسوية وحركة مخزون سريعة"
      [subtitle]="selectedProduct()?.name || ''"
      size="sm"
      (closed)="adjustModalOpen.set(false)"
    >
      @if (selectedProduct(); as prod) {
        <div
          style="background:var(--gold-50); border:1px solid var(--gold-200); border-radius:12px; padding:12px 16px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center;"
        >
          <span>الرصيد الفعلي الحالي:</span>
          <strong style="font-size:16px; color:var(--obsidian-900);"
            >{{ prod.stock }} {{ prod.unit }}</strong
          >
        </div>

        <form [formGroup]="adjustForm" (ngSubmit)="applyStockAdjustment()">
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div class="form-group">
              <label>نوع الحركة المخزنية</label>
              <select class="form-control" formControlName="mode">
                <option value="ADD">توريد / إضافة للمخزون (+)</option>
                <option value="SUB">صرف / خصم تالف من المخزون (-)</option>
                <option value="SET">تثبيت رصيد جرد فعلي مباشر (=)</option>
              </select>
            </div>

            <div class="form-group">
              <label>الكمية ({{ prod.unit }})</label>
              <input type="number" class="form-control" formControlName="quantity" min="0" />
            </div>
          </div>
        </form>
      }

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="adjustModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="applyStockAdjustment()">
          اعتماد التسوية
        </button>
      </div>
    </app-modal>

    <!-- ==================== 3. Category Management ShowDialog ==================== -->
    <app-modal
      [isOpen]="categoryModalOpen()"
      title="إدارة التصنيفات المخزنية"
      subtitle="إضافة أو تنظيم مجموعات الأصناف في المستودع"
      size="md"
      (closed)="categoryModalOpen.set(false)"
    >
      <form [formGroup]="categoryForm" (ngSubmit)="addCategory()" style="margin-bottom: 18px;">
        <div class="form-grid">
          <div class="form-group">
            <label>اسم التصنيف الجديد <span class="req">*</span></label>
            <input
              type="text"
              class="form-control"
              formControlName="name"
              placeholder="مثال: أجهزة نقاط البيع"
            />
          </div>
          <div class="form-group">
            <label>الوصف المختصر</label>
            <input
              type="text"
              class="form-control"
              formControlName="description"
              placeholder="وصف اختياري"
            />
          </div>
        </div>
        <div style="margin-top:10px; display:flex; justify-content:flex-end;">
          <button type="submit" class="btn btn-gold btn-sm">+ إضافة التصنيف</button>
        </div>
      </form>

      <div class="section-divider">
        <span>التصنيفات المعتمدة حالياً ({{ store.categories().length }})</span>
      </div>

      <div class="table-responsive">
        <table class="erp-table">
          <thead>
            <tr>
              <th>التصنيف</th>
              <th>الوصف</th>
              @if (perms.can('inventory.delete')) {
                <th>حذف</th>
              }
            </tr>
          </thead>
          <tbody>
            @for (cat of store.categories(); track cat.id) {
              <tr>
                <td class="cell-primary">{{ cat.name }}</td>
                <td>{{ cat.description || '—' }}</td>
                @if (perms.can('inventory.delete')) {
                  <td>
                    <button
                      type="button"
                      class="btn-icon btn-icon-danger"
                      (click)="removeCategory(cat)"
                    >
                      ×
                    </button>
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="categoryModalOpen.set(false)">
          إغلاق
        </button>
      </div>
    </app-modal>
  `,
})
export class InventoryList {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly searchText = signal<string>('');
  readonly categoryFilter = signal<string>('ALL');
  readonly stockFilter = signal<'ALL' | 'LOW' | 'HEALTHY'>('ALL');
  readonly currentPage = signal<number>(1);
  readonly pageSize = 7;

  readonly productModalOpen = signal<boolean>(false);
  readonly adjustModalOpen = signal<boolean>(false);
  readonly categoryModalOpen = signal<boolean>(false);

  readonly editingId = signal<string | null>(null);
  readonly selectedProduct = signal<Product | null>(null);

  readonly totalUnitsCount = computed(() =>
    this.store.products().reduce((sum, p) => sum + Number(p.stock || 0), 0),
  );

  readonly expectedRetailValue = computed(() =>
    this.store
      .products()
      .reduce((sum, p) => sum + Number(p.sellingPrice || 0) * Number(p.stock || 0), 0),
  );

  readonly filteredProducts = computed(() => {
    const q = this.searchText().trim().toLowerCase();
    const cat = this.categoryFilter();
    const sf = this.stockFilter();

    return this.store.products().filter((p) => {
      const matchCat = cat === 'ALL' || p.categoryId === cat;
      const matchStock =
        sf === 'ALL' ||
        (sf === 'LOW' && p.stock <= p.minStock) ||
        (sf === 'HEALTHY' && p.stock > p.minStock);
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      return matchCat && matchStock && matchQ;
    });
  });

  readonly paginatedProducts = computed(() => {
    const start = (this.currentPage() - 1) * this.pageSize;
    return this.filteredProducts().slice(start, start + this.pageSize);
  });

  readonly productForm = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    name: ['', Validators.required],
    categoryId: ['1', Validators.required],
    unit: ['جهاز', Validators.required],
    costPrice: [0, [Validators.required, Validators.min(0)]],
    sellingPrice: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    minStock: [5, [Validators.required, Validators.min(0)]],
    status: ['Active' as EntityStatus],
  });

  readonly adjustForm = this.fb.nonNullable.group({
    mode: ['ADD' as 'ADD' | 'SUB' | 'SET'],
    quantity: [1, [Validators.required, Validators.min(0)]],
  });

  readonly categoryForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    description: [''],
  });

  openAddProduct(): void {
    if (!this.perms.can('inventory.write')) return;
    this.editingId.set(null);
    const nextNum = 1001 + this.store.products().length;
    const defaultCatId = this.store.categories()[0]?.id || '1';
    this.productForm.reset({
      sku: `PRD-${nextNum}`,
      name: '',
      categoryId: defaultCatId,
      unit: 'جهاز',
      costPrice: 0,
      sellingPrice: 0,
      stock: 10,
      minStock: 5,
      status: 'Active',
    });
    this.productModalOpen.set(true);
  }

  openEditProduct(prod: Product): void {
    if (!prod.id || !this.perms.can('inventory.write')) return;
    this.editingId.set(prod.id);
    this.productForm.setValue({
      sku: prod.sku,
      name: prod.name,
      categoryId: prod.categoryId,
      unit: prod.unit,
      costPrice: Number(prod.costPrice),
      sellingPrice: Number(prod.sellingPrice),
      stock: Number(prod.stock),
      minStock: Number(prod.minStock),
      status: prod.status,
    });
    this.productModalOpen.set(true);
  }

  saveProduct(): void {
    if (!this.perms.can('inventory.write')) return;
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const raw = this.productForm.getRawValue();
    const matchedCat = this.store.categories().find((c) => c.id === raw.categoryId);
    const payload: Product = {
      ...raw,
      categoryName: matchedCat?.name || 'عام',
      costPrice: Number(raw.costPrice),
      sellingPrice: Number(raw.sellingPrice),
      stock: Number(raw.stock),
      minStock: Number(raw.minStock),
    };

    const id = this.editingId();
    if (id) {
      this.store.updateProduct(id, payload).subscribe({
        next: () => {
          this.productModalOpen.set(false);
          this.toast.success('تم تحديث بيانات الصنف بنجاح');
        },
      });
    } else {
      this.store.addProduct(payload).subscribe({
        next: () => {
          this.productModalOpen.set(false);
          this.toast.success('تمت إضافة الصنف للمخزون بنجاح');
        },
      });
    }
  }

  openStockAdjust(prod: Product): void {
    if (!this.perms.can('inventory.write')) return;
    this.selectedProduct.set(prod);
    this.adjustForm.reset({ mode: 'ADD', quantity: 1 });
    this.adjustModalOpen.set(true);
  }

  applyStockAdjustment(): void {
    if (!this.perms.can('inventory.write')) return;
    const prod = this.selectedProduct();
    if (!prod?.id || this.adjustForm.invalid) return;

    const { mode, quantity } = this.adjustForm.getRawValue();
    const qty = Number(quantity);
    let updatedStock = Number(prod.stock);

    if (mode === 'ADD') updatedStock += qty;
    else if (mode === 'SUB') updatedStock = Math.max(0, updatedStock - qty);
    else updatedStock = Math.max(0, qty);

    this.store.updateProduct(prod.id, { stock: updatedStock }).subscribe({
      next: () => {
        this.adjustModalOpen.set(false);
        this.toast.success(
          'تمت التسوية المخزنية',
          `الرصيد الجديد للصنف "${prod.name}": ${updatedStock} ${prod.unit}`,
        );
      },
    });
  }

  async confirmDeleteProduct(prod: Product): Promise<void> {
    if (!prod.id || !this.perms.can('inventory.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'تأكيد حذف الصنف المخزني',
      message: `هل أنت متأكد من حذف الصنف "${prod.name}" (${prod.sku}) نهائياً من المستودع؟`,
      confirmText: 'حذف الصنف',
      cancelText: 'تراجع',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteProduct(prod.id).subscribe({
      next: () => this.toast.success('تم حذف الصنف بنجاح'),
    });
  }

  addCategory(): void {
    if (!this.perms.can('inventory.write') || this.categoryForm.invalid) return;
    const raw = this.categoryForm.getRawValue();
    this.store.addCategory(raw).subscribe({
      next: () => {
        this.categoryForm.reset();
        this.toast.success('تمت إضافة التصنيف المخزني');
      },
    });
  }

  async removeCategory(cat: Category): Promise<void> {
    if (!cat.id || !this.perms.can('inventory.delete')) return;
    const ok = await this.dialog.confirm({
      title: 'حذف التصنيف',
      message: `هل تريد حذف التصنيف "${cat.name}"؟`,
      confirmText: 'حذف',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteCategory(cat.id).subscribe({
      next: () => this.toast.info('تم حذف التصنيف'),
    });
  }
}
