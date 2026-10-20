import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  /** Hides the "Showing 1–10 of 24" line, e.g. when a phone list is trimmed. */
  hideSummary?: boolean;
}

/** Build a compact page list: 1 … 4 5 6 … 12 */
function pageWindow(page: number, totalPages: number): (number | 'gap')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set<number>([1, totalPages, page]);
  if (page > 2) pages.add(page - 1);
  if (page < totalPages - 1) pages.add(page + 1);

  const sorted = [...pages].sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];

  sorted.forEach((value, index) => {
    if (index > 0 && value - sorted[index - 1] > 1) result.push('gap');
    result.push(value);
  });

  return result;
}

export function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  disabled = false,
  hideSummary = false,
}: PaginationProps) {
  if (total === 0) return null;

  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <nav
      className={`pagination${hideSummary ? ' pagination--compact' : ''}`}
      aria-label="Request history pagination"
    >
      {!hideSummary && (
        <p className="pagination__summary" aria-live="polite">
          Showing <strong>{first}</strong>–<strong>{last}</strong> of{' '}
          <strong>{total}</strong> requests
        </p>
      )}

      <div className="pagination__controls">
        <button
          type="button"
          className="page-button"
          onClick={() => onPageChange(page - 1)}
          disabled={disabled || page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <span className="page-button__label">Previous</span>
        </button>

        <ul className="page-list">
          {pageWindow(page, totalPages).map((entry, index) =>
            entry === 'gap' ? (
              <li key={`gap-${index}`} className="page-list__gap" aria-hidden="true">
                …
              </li>
            ) : (
              <li key={entry}>
                <button
                  type="button"
                  className={`page-button page-button--number${
                    entry === page ? ' is-active' : ''
                  }`}
                  onClick={() => onPageChange(entry)}
                  disabled={disabled}
                  aria-label={`Page ${entry}`}
                  aria-current={entry === page ? 'page' : undefined}
                >
                  {entry}
                </button>
              </li>
            )
          )}
        </ul>

        <button
          type="button"
          className="page-button"
          onClick={() => onPageChange(page + 1)}
          disabled={disabled || page >= totalPages}
          aria-label="Next page"
        >
          <span className="page-button__label">Next</span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
