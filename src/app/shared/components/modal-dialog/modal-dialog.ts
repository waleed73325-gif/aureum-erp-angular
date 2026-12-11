import { ChangeDetectionStrategy, Component, HostListener, input, output } from '@angular/core';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl';

@Component({
  selector: 'app-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isOpen()) {
      <div class="modal-backdrop" (click)="onBackdropClick($event)" role="dialog" aria-modal="true">
        <div class="modal-window" [class]="'modal-' + size()" (click)="$event.stopPropagation()">
          <div class="modal-gold-bar"></div>

          <div class="modal-header">
            <div class="modal-title-wrap">
              <div class="modal-badge">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                >
                  <polygon
                    points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"
                  ></polygon>
                </svg>
              </div>
              <div>
                <h3>{{ title() }}</h3>
                @if (subtitle()) {
                  <p>{{ subtitle() }}</p>
                }
              </div>
            </div>

            <button type="button" class="modal-close" (click)="closed.emit()" aria-label="إغلاق">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="modal-body">
            <ng-content></ng-content>
          </div>

          @if (showFooter()) {
            <div class="modal-footer no-print">
              <ng-content select="[modal-footer]"></ng-content>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [
    `
      .modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 1100;
        background: rgba(11, 14, 19, 0.64);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: backdropFade 0.2s ease-out;
      }

      @keyframes backdropFade {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      .modal-window {
        width: 100%;
        max-height: calc(100vh - 40px);
        background: var(--bg-surface);
        border-radius: var(--radius-xl);
        box-shadow: var(--shadow-dialog);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        position: relative;
        animation: dialogPopCenter 0.26s cubic-bezier(0.16, 1, 0.3, 1);
      }

      @keyframes dialogPopCenter {
        from {
          opacity: 0;
          transform: scale(0.91) translateY(16px);
        }
        to {
          opacity: 1;
          transform: scale(1) translateY(0);
        }
      }

      .modal-sm {
        max-width: 440px;
      }
      .modal-md {
        max-width: 620px;
      }
      .modal-lg {
        max-width: 840px;
      }
      .modal-xl {
        max-width: 1040px;
      }

      .modal-gold-bar {
        height: 4px;
        width: 100%;
        background: linear-gradient(90deg, #7a5505 0%, #d4a736 50%, #966b06 100%);
        flex-shrink: 0;
      }

      .modal-header {
        padding: 18px 24px;
        border-bottom: 1px solid var(--border-color);
        background: var(--bg-subtle);
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 14px;
        flex-shrink: 0;
      }

      .modal-title-wrap {
        display: flex;
        align-items: center;
        gap: 12px;

        .modal-badge {
          width: 40px;
          height: 40px;
          border-radius: 11px;
          background: var(--obsidian-900);
          color: var(--gold-300);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          box-shadow: 0 4px 10px rgba(18, 23, 32, 0.16);
        }

        h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 800;
          color: var(--obsidian-900);
        }

        p {
          margin: 2px 0 0;
          font-size: 12.5px;
          color: var(--text-secondary);
        }
      }

      .modal-close {
        width: 34px;
        height: 34px;
        border-radius: 9px;
        border: 1px solid var(--border-color);
        background: var(--bg-surface);
        color: var(--text-secondary);
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: all 0.18s ease;

        &:hover {
          background: var(--danger-bg);
          color: var(--danger-text);
          border-color: var(--danger-border);
        }
      }

      .modal-body {
        padding: 22px 24px;
        overflow-y: auto;
        flex: 1;
      }

      .modal-footer {
        padding: 14px 24px;
        border-top: 1px solid var(--border-color);
        background: var(--bg-subtle);
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 10px;
        flex-shrink: 0;
      }

      @media print {
        .modal-backdrop {
          position: static;
          inset: auto;
          background: transparent;
          backdrop-filter: none;
          padding: 0;
          display: block;
        }

        .modal-window {
          max-width: 100% !important;
          max-height: none !important;
          box-shadow: none;
          border-radius: 0;
          overflow: visible;
        }

        .modal-gold-bar,
        .modal-header,
        .modal-footer {
          display: none !important;
        }

        .modal-body {
          padding: 0;
          overflow: visible;
        }
      }
    `,
  ],
})
export class ModalDialog {
  readonly isOpen = input.required<boolean>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly size = input<ModalSize>('md');
  readonly showFooter = input<boolean>(true);
  readonly closeOnBackdrop = input<boolean>(true);

  readonly closed = output<void>();

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen()) {
      this.closed.emit();
    }
  }

  onBackdropClick(event: MouseEvent): void {
    if (this.closeOnBackdrop() && event.target === event.currentTarget) {
      this.closed.emit();
    }
  }
}
