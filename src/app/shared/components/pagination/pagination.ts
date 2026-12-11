import { ChangeDetectionStrategy, Component, computed, effect, input, output } from '@angular/core';

@Component({
  selector: 'app-pagination',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (totalItems() > pageSize()) {
      <div class="pagination-bar">
        <span class="pagination-summary">
          عرض <strong>{{ startItem() }}</strong> - <strong>{{ endItem() }}</strong> من أصل
          <strong>{{ totalItems() }}</strong> سجل
        </span>

        <div class="pagination-controls">
          <button
            type="button"
            class="page-btn"
            [disabled]="safeCurrentPage() <= 1"
            (click)="pageChange.emit(safeCurrentPage() - 1)"
          >
            السابق
          </button>

          @for (p of pages(); track p) {
            <button
              type="button"
              class="page-btn"
              [class.active]="p === safeCurrentPage()"
              (click)="pageChange.emit(p)"
            >
              {{ p }}
            </button>
          }

          <button
            type="button"
            class="page-btn"
            [disabled]="safeCurrentPage() >= totalPages()"
            (click)="pageChange.emit(safeCurrentPage() + 1)"
          >
            التالي
          </button>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .pagination-bar {
        padding: 13px 20px;
        border-top: 1px solid var(--border-color);
        background: var(--bg-subtle);
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
      }

      .pagination-summary {
        font-size: 12.5px;
        color: var(--text-secondary);
      }

      .pagination-controls {
        display: flex;
        align-items: center;
        gap: 6px;
      }

      .page-btn {
        min-width: 34px;
        height: 32px;
        padding: 0 10px;
        border-radius: 7px;
        border: 1px solid var(--border-color);
        background: var(--bg-surface);
        color: var(--text-primary);
        font-size: 12.5px;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.16s ease;

        &:hover:not(:disabled):not(.active) {
          border-color: var(--gold-400);
          color: var(--gold-700);
          background: var(--gold-50);
        }

        &.active {
          background: var(--gold-gradient);
          color: #ffffff;
          border-color: transparent;
          box-shadow: 0 3px 8px rgba(184, 134, 11, 0.25);
        }

        &:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
      }
    `,
  ],
})
export class Pagination {
  readonly currentPage = input.required<number>();
  readonly totalItems = input.required<number>();
  readonly pageSize = input<number>(8);

  readonly pageChange = output<number>();

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.totalItems() / this.pageSize())));

  readonly safeCurrentPage = computed(() =>
    Math.min(Math.max(1, this.currentPage()), this.totalPages()),
  );

  readonly startItem = computed(() =>
    this.totalItems() === 0 ? 0 : (this.safeCurrentPage() - 1) * this.pageSize() + 1,
  );

  readonly endItem = computed(() =>
    Math.min(this.safeCurrentPage() * this.pageSize(), this.totalItems()),
  );

  readonly pages = computed(() => {
    const total = this.totalPages();
    return Array.from({ length: total }, (_, idx) => idx + 1);
  });

  constructor() {
    effect(() => {
      const current = this.currentPage();
      const maxPage = this.totalPages();
      if (current > maxPage) {
        this.pageChange.emit(maxPage);
      } else if (current < 1) {
        this.pageChange.emit(1);
      }
    });
  }
}
