import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (toast of toastService.toasts(); track toast.id) {
        <div class="toast-card" [class]="'toast-' + toast.type">
          <div class="toast-indicator"></div>
          <div class="toast-icon">
            @switch (toast.type) {
              @case ('success') {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
              }
              @case ('error') {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="15" y1="9" x2="9" y2="15"></line>
                  <line x1="9" y1="9" x2="15" y2="15"></line>
                </svg>
              }
              @default {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <circle cx="12" cy="12" r="10"></circle>
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              }
            }
          </div>
          <div class="toast-content">
            <strong>{{ toast.title }}</strong>
            @if (toast.message) {
              <span>{{ toast.message }}</span>
            }
          </div>
          <button
            type="button"
            class="toast-close"
            (click)="toastService.dismiss(toast.id)"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>
      }
    </div>
  `,
  styles: [
    `
      .toast-stack {
        position: fixed;
        bottom: 22px;
        left: 22px;
        z-index: 1400;
        display: flex;
        flex-direction: column;
        gap: 10px;
        max-width: 370px;
        width: calc(100vw - 44px);
        pointer-events: none;
      }

      .toast-card {
        pointer-events: auto;
        background: var(--obsidian-900);
        color: #ffffff;
        border-radius: 12px;
        padding: 13px 15px;
        display: flex;
        align-items: center;
        gap: 12px;
        box-shadow: 0 14px 32px rgba(11, 14, 19, 0.35);
        border: 1px solid var(--obsidian-700);
        position: relative;
        overflow: hidden;
        animation: toastSlideIn 0.25s cubic-bezier(0.16, 1, 0.3, 1);
      }

      @keyframes toastSlideIn {
        from {
          opacity: 0;
          transform: translateX(-24px) scale(0.96);
        }
        to {
          opacity: 1;
          transform: translateX(0) scale(1);
        }
      }

      .toast-indicator {
        position: absolute;
        top: 0;
        right: 0;
        width: 4px;
        height: 100%;
        background: var(--gold-400);
      }

      .toast-icon {
        width: 32px;
        height: 32px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        background: rgba(203, 160, 66, 0.16);
        color: var(--gold-300);
      }

      .toast-success {
        .toast-indicator {
          background: #10b981;
        }
        .toast-icon {
          background: rgba(16, 185, 129, 0.16);
          color: #34d399;
        }
      }

      .toast-error {
        .toast-indicator {
          background: #ef4444;
        }
        .toast-icon {
          background: rgba(239, 68, 68, 0.18);
          color: #f87171;
        }
      }

      .toast-warning {
        .toast-indicator {
          background: #f59e0b;
        }
        .toast-icon {
          background: rgba(245, 158, 11, 0.18);
          color: #fbbf24;
        }
      }

      .toast-content {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;

        strong {
          font-size: 13.5px;
          font-weight: 700;
        }

        span {
          font-size: 12px;
          color: #cbd5e1;
        }
      }

      .toast-close {
        background: transparent;
        border: 0;
        color: #94a3b8;
        font-size: 19px;
        cursor: pointer;
        padding: 0 4px;
        line-height: 1;

        &:hover {
          color: #ffffff;
        }
      }
    `,
  ],
})
export class ToastContainer {
  readonly toastService = inject(ToastService);
}
