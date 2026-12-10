import { Injectable, signal } from '@angular/core';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: number;
  title: string;
  message?: string;
  type: ToastType;
}

@Injectable({
  providedIn: 'root',
})
export class ToastService {
  private counter = 0;
  readonly toasts = signal<ToastItem[]>([]);

  show(title: string, type: ToastType = 'success', message?: string, durationMs = 3600): void {
    const id = ++this.counter;
    this.toasts.update((list) => [...list, { id, title, message, type }]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(title: string, message?: string): void {
    this.show(title, 'success', message);
  }

  error(title: string, message?: string): void {
    this.show(title, 'error', message, 4800);
  }

  warning(title: string, message?: string): void {
    this.show(title, 'warning', message, 4200);
  }

  info(title: string, message?: string): void {
    this.show(title, 'info', message);
  }

  dismiss(id: number): void {
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
