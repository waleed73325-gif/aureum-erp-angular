import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { EntityStatus, User, UserRole } from '../../../core/models/erp.models';
import { AuthService } from '../../../core/services/auth.service';
import { ErpStoreService } from '../../../core/services/erp-store.service';
import { PermissionService } from '../../../core/services/permission.service';
import { DialogService } from '../../../shared/services/dialog.service';
import { ToastService } from '../../../shared/services/toast.service';
import { ModalDialog } from '../../../shared/components/modal-dialog/modal-dialog';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ModalDialog],
  templateUrl: './settings-page.html',
  styleUrl: './settings-page.scss',
})
export class SettingsPage {
  readonly store = inject(ErpStoreService);
  readonly perms = inject(PermissionService);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);
  private readonly dialog = inject(DialogService);
  private readonly toast = inject(ToastService);

  readonly userModalOpen = signal<boolean>(false);
  readonly editingUserId = signal<string | null>(null);
  readonly isSaving = signal<boolean>(false);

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
    password: ['', [Validators.required, Validators.minLength(8)]],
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
    if (!this.perms.can('settings.manage') || this.isSaving()) return;
    if (this.settingsForm.invalid) return;
    const raw = this.settingsForm.getRawValue();
    this.isSaving.set(true);
    this.store
      .saveSettings({
        ...raw,
        vatRate: Number(raw.vatRate),
      })
      .pipe(finalize(() => this.isSaving.set(false)))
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
    if (!this.perms.can('settings.manage')) return;
    this.editingUserId.set(null);
    this.userForm.controls.password.setValidators([Validators.required, Validators.minLength(8)]);
    this.userForm.controls.password.updateValueAndValidity();
    this.userForm.reset({
      fullName: '',
      username: '',
      password: '',
      role: 'مسؤول مبيعات',
      email: '',
      phone: '',
      status: 'Active',
    });
    this.userModalOpen.set(true);
  }

  openEditUser(user: User): void {
    if (!user.id || !this.perms.can('settings.manage')) return;
    this.editingUserId.set(user.id);
    this.userForm.controls.password.clearValidators();
    this.userForm.controls.password.updateValueAndValidity();
    this.userForm.setValue({
      fullName: user.fullName,
      username: user.username,
      password: '',
      role: user.role,
      email: user.email,
      phone: user.phone,
      status: user.status,
    });
    this.userModalOpen.set(true);
  }

  saveUser(): void {
    if (!this.perms.can('settings.manage') || this.isSaving()) return;
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }
    const raw = this.userForm.getRawValue();
    const id = this.editingUserId();
    this.isSaving.set(true);

    if (id) {
      const updatePayload: Partial<User> = {
        fullName: raw.fullName,
        username: raw.username,
        role: raw.role,
        email: raw.email,
        phone: raw.phone,
        status: raw.status,
        ...(raw.password.trim() ? { password: raw.password.trim() } : {}),
      };
      this.store
        .updateUser(id, updatePayload)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.userModalOpen.set(false);
            this.toast.success('تم تحديث بيانات المستخدم بنجاح');
          },
        });
    } else {
      this.store
        .addUser(raw)
        .pipe(finalize(() => this.isSaving.set(false)))
        .subscribe({
          next: () => {
            this.userModalOpen.set(false);
            this.toast.success('تمت إضافة المستخدم الجديد بنجاح');
          },
        });
    }
  }

  async deleteUser(user: User): Promise<void> {
    if (!user.id || !this.perms.can('settings.manage')) return;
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
