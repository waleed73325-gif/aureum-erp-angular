import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { EntityStatus, User, UserRole } from '../../../core/models/erp.models';
import { AuthService } from '../../../core/services/auth.service';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalDialog],
  template: `
    <div class="erp-page">
      <div class="page-header">
        <div class="page-title-group">
          <h1>إعدادات المنشأة وإدارة المستخدمين</h1>
          <p>تخصيص هوية الشركة والبيانات الضريبية والعملة وإدارة حسابات وصلاحيات المستخدمين</p>
        </div>

        <div class="page-actions">
          <button type="button" class="btn btn-gold" (click)="openAddUser()">
            + إضافة مستخدم للنظام
          </button>
        </div>
      </div>

      <!-- Company Settings Form Card -->
      <div class="surface-card" style="padding: 24px;">
        <div class="section-divider" style="margin-top: 0;">
          <span>الهوية التجارية والإعدادات الضريبية للمنشأة</span>
        </div>

        <form [formGroup]="settingsForm" (ngSubmit)="saveCompanySettings()">
          <div class="form-grid-3">
            <div class="form-group">
              <label>اسم الشركة / المنشأة <span class="req">*</span></label>
              <input type="text" class="form-control" formControlName="companyName" />
            </div>

            <div class="form-group">
              <label>الوصف التجاري المختصر</label>
              <input type="text" class="form-control" formControlName="companyTagline" />
            </div>

            <div class="form-group">
              <label>الرقم الضريبي للمنشأة</label>
              <input type="text" class="form-control" formControlName="taxNumber" />
            </div>

            <div class="form-group">
              <label>رقم السجل التجاري</label>
              <input type="text" class="form-control" formControlName="crNumber" />
            </div>

            <div class="form-group">
              <label>العملة الرسمية للنظام</label>
              <select class="form-control" formControlName="currency">
                <option value="ر.س">ريال سعودي (ر.س)</option>
                <option value="ر.ي">ريال يمني (ر.ي)</option>
                <option value="$">دولار أمريكي ($)</option>
                <option value="د.إ">درهم إماراتي (د.إ)</option>
              </select>
            </div>

            <div class="form-group">
              <label>نسبة ضريبة القيمة المضافة (%)</label>
              <input
                type="number"
                class="form-control"
                formControlName="vatRate"
                min="0"
                max="100"
              />
            </div>

            <div class="form-group">
              <label>رقم الهاتف الموحد</label>
              <input type="text" class="form-control" formControlName="phone" />
            </div>

            <div class="form-group">
              <label>البريد الرسمي</label>
              <input type="email" class="form-control" formControlName="email" />
            </div>

            <div class="form-group">
              <label>بادئة ترقيم الفواتير</label>
              <input type="text" class="form-control" formControlName="invoicePrefix" />
            </div>
          </div>

          <div class="form-group" style="margin-top: 14px;">
            <label>العنوان الوطني / المقر الرئيسي</label>
            <input type="text" class="form-control" formControlName="address" />
          </div>

          <div style="margin-top: 18px; display:flex; justify-content:flex-end;">
            <button type="submit" class="btn btn-gold">حفظ واعتماد إعدادات المنشأة</button>
          </div>
        </form>
      </div>

      <!-- Users & Permissions Table -->
      <div class="surface-card">
        <div class="card-toolbar">
          <strong>حسابات مستخدمي النظام والصلاحيات ({{ store.users().length }})</strong>
          <span class="badge badge-gold">تحكم كامل بالصلاحيات</span>
        </div>

        <div class="table-responsive">
          <table class="erp-table">
            <thead>
              <tr>
                <th>الاسم الكامل</th>
                <th>اسم الدخول</th>
                <th>الدور والصلاحية</th>
                <th>البريد والهاتف</th>
                <th>الحالة</th>
                <th>الإجراءات</th>
              </tr>
            </thead>
            <tbody>
              @for (u of store.users(); track u.id) {
                <tr>
                  <td class="cell-primary">{{ u.fullName }}</td>
                  <td>
                    <span class="cell-code">{{ u.username }}</span>
                  </td>
                  <td>
                    <span class="badge badge-gold">{{ u.role }}</span>
                  </td>
                  <td>
                    <span>{{ u.email }}</span>
                    <span class="cell-sub">{{ u.phone }}</span>
                  </td>
                  <td>
                    @if (u.status === 'Active') {
                      <span class="badge badge-success">نشط</span>
                    } @else {
                      <span class="badge badge-danger">موقوف</span>
                    }
                  </td>
                  <td>
                    <div class="row-actions">
                      <button
                        type="button"
                        class="btn-icon"
                        title="تعديل المستخدم"
                        (click)="openEditUser(u)"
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
                      <button
                        type="button"
                        class="btn-icon btn-icon-danger"
                        title="حذف المستخدم"
                        (click)="deleteUser(u)"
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
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Add / Edit System User ShowDialog -->
    <app-modal
      [isOpen]="userModalOpen()"
      [title]="editingUserId() ? 'تعديل حساب وصلاحية المستخدم' : 'إضافة مستخدم جديد للنظام'"
      subtitle="تحديد بيانات الدخول ومستوى الصلاحية الإدارية"
      size="md"
      (closed)="userModalOpen.set(false)"
    >
      <form [formGroup]="userForm" (ngSubmit)="saveUser()">
        <div class="form-grid">
          <div class="form-group">
            <label>الاسم الكامل <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="fullName" />
          </div>

          <div class="form-group">
            <label>الدور والصلاحية <span class="req">*</span></label>
            <select class="form-control" formControlName="role">
              <option value="مدير النظام">مدير النظام</option>
              <option value="محاسب مالي">محاسب مالي</option>
              <option value="مسؤول مبيعات">مسؤول مبيعات</option>
              <option value="أمين مخزن">أمين مخزن</option>
            </select>
          </div>

          <div class="form-group">
            <label>اسم المستخدم للدخول <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="username" />
          </div>

          <div class="form-group">
            <label>كلمة المرور <span class="req">*</span></label>
            <input type="text" class="form-control" formControlName="password" />
          </div>

          <div class="form-group">
            <label>البريد الإلكتروني</label>
            <input type="email" class="form-control" formControlName="email" />
          </div>

          <div class="form-group">
            <label>رقم الهاتف</label>
            <input type="text" class="form-control" formControlName="phone" />
          </div>

          <div class="form-group col-span-2">
            <label>حالة الحساب</label>
            <select class="form-control" formControlName="status">
              <option value="Active">نشط (مسموح له بالدخول)</option>
              <option value="Inactive">موقوف</option>
            </select>
          </div>
        </div>
      </form>

      <div modal-footer>
        <button type="button" class="btn btn-outline" (click)="userModalOpen.set(false)">
          إلغاء
        </button>
        <button type="button" class="btn btn-gold" (click)="saveUser()">
          {{ editingUserId() ? 'حفظ التعديلات' : 'إنشاء الحساب' }}
        </button>
      </div>
    </app-modal>
  `,
})
export class SettingsPage {
  readonly store = inject(ErpStoreService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly userModalOpen = signal<boolean>(false);
  readonly editingUserId = signal<string | null>(null);

  readonly settingsForm = this.fb.nonNullable.group({
    companyName: ['', Validators.required],
    companyTagline: [''],
    taxNumber: [''],
    crNumber: [''],
    currency: ['ر.س', Validators.required],
    vatRate: [15, [Validators.required, Validators.min(0)]],
    phone: [''],
    email: [''],
    address: [''],
    invoicePrefix: ['INV-2026-'],
    purchasePrefix: ['PO-2026-'],
  });

  readonly userForm = this.fb.nonNullable.group({
    fullName: ['', Validators.required],
    username: ['', Validators.required],
    password: ['123456', Validators.required],
    role: ['مسؤول مبيعات' as UserRole, Validators.required],
    email: [''],
    phone: [''],
    status: ['Active' as EntityStatus],
  });

  constructor() {
    effect(() => {
      const s = this.store.settings();
      this.settingsForm.patchValue(s, { emitEvent: false });
    });
  }

  saveCompanySettings(): void {
    if (this.settingsForm.invalid) return;
    const raw = this.settingsForm.getRawValue();
    this.store
      .saveSettings({
        ...raw,
        vatRate: Number(raw.vatRate),
      })
      .subscribe({
        next: () => {
          this.toast.success(
            'تم حفظ إعدادات المنشأة',
            'تم تطبيق التغييرات على كافة الفواتير والتقارير',
          );
        },
      });
  }

  openAddUser(): void {
    this.editingUserId.set(null);
    this.userForm.reset({
      fullName: '',
      username: '',
      password: '123456',
      role: 'مسؤول مبيعات',
      email: '',
      phone: '',
      status: 'Active',
    });
    this.userModalOpen.set(true);
  }

  openEditUser(user: User): void {
    if (!user.id) return;
    this.editingUserId.set(user.id);
    this.userForm.setValue({
      fullName: user.fullName,
      username: user.username,
      password: user.password || '123456',
      role: user.role,
      email: user.email,
      phone: user.phone,
      status: user.status,
    });
    this.userModalOpen.set(true);
  }

  saveUser(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }
    const raw = this.userForm.getRawValue();
    const id = this.editingUserId();

    if (id) {
      this.store.updateUser(id, raw).subscribe({
        next: () => {
          this.userModalOpen.set(false);
          this.toast.success('تم تحديث بيانات المستخدم بنجاح');
        },
      });
    } else {
      this.store.addUser(raw).subscribe({
        next: () => {
          this.userModalOpen.set(false);
          this.toast.success('تمت إضافة المستخدم الجديد بنجاح');
        },
      });
    }
  }

  async deleteUser(user: User): Promise<void> {
    if (!user.id) return;
    if (user.username === this.auth.currentUser()?.username) {
      await this.dialog.alert(
        'عملية غير مسموحة',
        'لا يمكنك حذف حساب المستخدم المسجل دخوله حالياً.',
        'warning',
      );
      return;
    }

    const ok = await this.dialog.confirm({
      title: 'تأكيد حذف المستخدم',
      message: `هل أنت متأكد من حذف حساب المستخدم "${user.fullName}" (${user.username})؟`,
      confirmText: 'حذف الحساب',
      variant: 'danger',
    });
    if (!ok) return;

    this.store.deleteUser(user.id).subscribe({
      next: () => this.toast.success('تم حذف المستخدم بنجاح'),
    });
  }
}
