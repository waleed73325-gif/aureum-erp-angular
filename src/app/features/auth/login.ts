import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly toast = inject(ToastService);

  readonly errorMessage = signal<string>('');
  readonly isLoading = signal<boolean>(false);
  readonly showPassword = signal<boolean>(false);

  readonly loginForm = this.fb.nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  constructor() {
    if (this.authService.isLoggedIn()) {
      this.router.navigate(['/dashboard']);
    }
  }

  togglePasswordVisibility(): void {
    this.showPassword.update((prev) => !prev);
  }

  fillDemoCredentials(username = 'admin'): void {
    this.loginForm.setValue({
      username,
      password: '123456',
    });
    this.errorMessage.set('');
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isLoading.set(true);
    this.errorMessage.set('');

    const { username, password } = this.loginForm.getRawValue();

    this.authService.login(username, password).subscribe({
      next: (result) => {
        this.isLoading.set(false);
        if (result.success) {
          const user = this.authService.currentUser();
          this.toast.success(
            `مرحباً بك، ${user?.fullName || username}`,
            `تم تسجيل الدخول بصلاحية: ${user?.role || 'مستخدم'}`,
          );
          this.router.navigate(['/dashboard']);
        } else {
          this.errorMessage.set(result.message || 'بيانات الدخول غير صحيحة');
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('حدث خطأ أثناء الاتصال بالنظام');
      },
    });
  }
}
