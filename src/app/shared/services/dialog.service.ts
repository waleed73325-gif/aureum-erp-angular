import { Injectable, signal } from '@angular/core';

export type DialogVariant = 'danger' | 'warning' | 'success' | 'info' | 'gold';

export interface ConfirmDialogConfig {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  variant?: DialogVariant;
  alertOnly?: boolean;
}

interface ActiveConfirmState extends ConfirmDialogConfig {
  resolve: (result: boolean) => void;
}

@Injectable({
  providedIn: 'root',
})
export class DialogService {
  readonly activeDialog = signal<ActiveConfirmState | null>(null);

  confirm(config: ConfirmDialogConfig): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.activeDialog.set({
        confirmText: 'تأكيد',
        cancelText: 'إلغاء',
        variant: 'gold',
        alertOnly: false,
        ...config,
        resolve,
      });
    });
  }

  alert(title: string, message: string, variant: DialogVariant = 'info'): Promise<boolean> {
    return this.confirm({
      title,
      message,
      confirmText: 'حسناً، فهمت',
      variant,
      alertOnly: true,
    });
  }

  close(result: boolean): void {
    const current = this.activeDialog();
    if (current) {
      current.resolve(result);
      this.activeDialog.set(null);
    }
  }
}
