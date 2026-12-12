import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  Category,
  EntityStatus,
  Product,
  StockMovement,
  StockMovementMode,
} from '../../../core/models/erp.models';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { nextSequenceCode } from '../../../core/utils/erp-sequence.util';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';
import { Pagination } from '../../../shared/components/pagination/pagination';

@Component({
  selector: 'app-inventory-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, ReactiveFormsModule, ModalDialog, Pagination],
  templateUrl: './inventory-list.html',
  styleUrl: './inventory-list.scss',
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
  readonly movementsModalOpen = signal<boolean>(false);
  readonly categoryModalOpen = signal<boolean>(false);

  readonly editingId = signal<string | null>(null);
  readonly selectedProduct = signal<Product | null>(null);
  readonly productMovements = signal<StockMovement[]>([]);
  readonly loadingMovements = signal<boolean>(false);
  readonly isSaving = signal<boolean>(false);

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
    const list = this.filteredProducts();
    const totalPages = Math.max(1, Math.ceil(list.length / this.pageSize));
    const safePage = Math.min(Math.max(1, this.currentPage()), totalPages);
    const start = (safePage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  });

  readonly productForm = this.fb.nonNullable.group({
    sku: ['', Validators.required],
    name: ['', Validators.required],
    categoryId: ['1', Validators.required],
    unit: ['جهاز', Validators.required],
    costPrice: [0, [Validators.required, Validators.min(0)]],
    sellingPrice: [0, [Validators.required, Validators.min(0)]],
    minStock: [5, [Validators.required, Validators.min(0)]],
    status: ['Active' as EntityStatus],
  });

  readonly adjustForm = this.fb.nonNullable.group({
    mode: ['ADD' as StockMovementMode],
    quantity: [1, [Validators.required, Validators.min(0)]],
    warehouse: ['المستودع الرئيسي', Validators.required],
    reason: ['', [Validators.required, Validators.minLength(3)]],
    reference: [''],
  });

  readonly categoryForm = this.fb.nonNullable.group({
    name: ['', Validators.required],
    description: [''],
  });

  openAddProduct(): void {
    if (!this.perms.can('inventory.write')) return;
    this.editingId.set(null);
    const nextSku = nextSequenceCode(
      this.store.products().map((p) => p.sku),
      'PRD-',
      4,
      1001,
    );
    const defaultCatId = this.store.categories()[0]?.id || '1';
    this.productForm.reset({
      sku: nextSku,
      name: '',
      categoryId: defaultCatId,
      unit: 'جهاز',
      costPrice: 0,
      sellingPrice: 0,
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
      minStock: Number(prod.minStock),
      status: prod.status,
    });
    this.productModalOpen.set(true);
  }

  saveProduct(): void {
    if (!this.perms.can('inventory.write') || this.isSaving()) return;
    if (this.productForm.invalid) {
      this.productForm.markAllAsTouched();
      return;
    }

    const raw = this.productForm.getRawValue();
    const matchedCat = this.store.categories().find((c) => c.id === raw.categoryId);
    const payload = {
      ...raw,
      categoryName: matchedCat?.name || 'عام',
      costPrice: Number(raw.costPrice),
      sellingPrice: Number(raw.sellingPrice),
      minStock: Number(raw.minStock),
    };

    const id = this.editingId();
    this.isSaving.set(true);
    if (id) {
      this.store
        .updateProduct(id, payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.productModalOpen.set(false);
            this.toast.success('تم تحديث بيانات الصنف بنجاح');
          },
        });
    } else {
      this.store
        .addProduct(payload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.productModalOpen.set(false);
            this.toast.success(
              'تمت إضافة الصنف بنجاح',
              'يبدأ الصنف برصيد 0 — استخدم حركة المخزون الموثقة لإضافة الكمية الافتتاحية.',
            );
          },
        });
    }
  }

  openStockAdjust(prod: Product): void {
    if (!this.perms.can('inventory.write')) return;
    this.selectedProduct.set(prod);
    this.adjustForm.reset({
      mode: 'ADD',
      quantity: 1,
      warehouse: 'المستودع الرئيسي',
      reason: '',
      reference: '',
    });
    this.adjustModalOpen.set(true);
  }

  applyStockAdjustment(): void {
    if (!this.perms.can('inventory.write') || this.isSaving()) return;
    const prod = this.selectedProduct();
    if (!prod?.id || this.adjustForm.invalid) {
      this.adjustForm.markAllAsTouched();
      return;
    }

    const { mode, quantity, warehouse, reason, reference } = this.adjustForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .createStockMovement(prod.id, {
        mode,
        quantity: Number(quantity),
        warehouse: warehouse.trim() || 'المستودع الرئيسي',
        reason: reason.trim(),
        reference: reference.trim() || undefined,
      })
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
        next: (res) => {
          this.adjustModalOpen.set(false);
          this.toast.success(
            'تم توثيق الحركة المخزنية',
            `الرصيد الجديد للصنف "${prod.name}": ${res.product.stock} ${prod.unit}`,
          );
        },
      });
  }

  openMovementsHistory(prod: Product): void {
    if (!prod.id || !this.perms.can('inventory.viewMovements')) return;
    this.selectedProduct.set(prod);
    this.productMovements.set([]);
    this.movementsModalOpen.set(true);
    this.loadingMovements.set(true);
    this.store
      .getStockMovements(prod.id)
      .pipe(finalize(() => this.loadingMovements.set(false)))
      .subscribe({
        next: (rows) => this.productMovements.set(rows),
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
    if (!this.perms.can('inventory.write') || this.categoryForm.invalid || this.isSaving()) return;
    const raw = this.categoryForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .addCategory(raw)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe({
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
