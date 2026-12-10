import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { DialogService } from '../../services/dialog.service';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (dialogService.activeDialog(); as dlg) {
      <div class="confirm-backdrop" (click)="onCancel()" role="alertdialog" aria-modal="true">
        <div class="confirm-box" (click)="$event.stopPropagation()">
          <div class="confirm-icon" [class]="'icon-' + (dlg.variant || 'gold')">
            @switch (dlg.variant) {
              @case ('danger') {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polyline points="3 6 5 6 21 6"></polyline>
                  <path
                    d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
                  ></path>
                  <line x1="10" y1="11" x2="10" y2="17"></line>
                  <line x1="14" y1="11" x2="14" y2="17"></line>
                </svg>
              }
              @case ('success') {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              }
              @case ('warning') {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <path
                    d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                  ></path>
                  <line x1="12" y1="9" x2="12" y2="13"></line>
                  <line x1="12" y1="17" x2="12.01" y2="17"></line>
                </svg>
              }
              @default {
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="28"
                  height="28"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.2"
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

          <h3>{{ dlg.title }}</h3>
          <p>{{ dlg.message }}</p>

          <div class="confirm-actions">
            @if (!dlg.alertOnly) {
              <button type="button" class="btn btn-outline" (click)="onCancel()">
                {{ dlg.cancelText }}
              </button>
            }
            <button
              type="button"
              class="btn"
              [class.btn-danger]="dlg.variant === 'danger'"
              [class.btn-gold]="dlg.variant !== 'danger'"
              (click)="dialogService.close(true)"
            >
              {{ dlg.confirmText }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .confirm-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1300;
        background: rgba(11, 14, 19, 0.68);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: fadeIn 0.18s ease-out;
      }

      @keyframes fadeIn {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      .confirm-box {
        width: 100%;
        max-width: 420px;
        background: var(--bg-surface);
        border-radius: 20px;
        padding: 28px 26px 24px;
        text-align: center;
        box-shadow: var(--shadow-dialog);
        border-top: 4px solid var(--gold-500);
        animation: popScale 0.24s cubic-bezier(0.16, 1, 0.3, 1);

        h3 {
          margin: 0 0 8px;
          font-size: 19px;
          font-weight: 800;
          color: var(--obsidian-900);
        }

        p {
          margin: 0 0 24px;
          font-size: 14px;
          line-height: 1.65;
          color: var(--text-secondary);
        }
      }

      @keyframes popScale {
        from {
          opacity: 0;
          transform: scale(0.88) translateY(14px);
        }
        to {
          opacity: 1;
          transform: scale(1) translateY(0);
        }
      }

      .confirm-icon {
        width: 62px;
        height: 62px;
        margin: 0 auto 16px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;

        &.icon-gold,
        &.icon-info {
          background: var(--gold-50);
          color: var(--gold-600);
          border: 2px solid var(--gold-200);
        }

        &.icon-danger {
          background: var(--danger-bg);
          color: var(--danger-text);
          border: 2px solid var(--danger-border);
        }

        &.icon-warning {
          background: var(--warning-bg);
          color: var(--warning-text);
          border: 2px solid var(--warning-border);
        }

        &.icon-success {
          background: var(--success-bg);
          color: var(--success-text);
          border: 2px solid var(--success-border);
        }
      }

      .confirm-actions {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;

        .btn {
          min-width: 120px;
        }
      }
    `,
  ],
})
export class ConfirmDialog {
  readonly dialogService = inject(DialogService);

  @HostListener('document:keydown.escape')
  onCancel(): void {
    if (this.dialogService.activeDialog()) {
      this.dialogService.close(false);
    }
  }
}
