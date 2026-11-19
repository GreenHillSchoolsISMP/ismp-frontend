import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { Ticket } from '../requestTypes';
import { ErrorState } from './ErrorState';
import { TableSkeleton } from './TableSkeleton';
import { TicketTable } from './TicketTable';

interface TicketPreviewProps {
  /** "Incidents" or "Service requests". */
  title: string;
  icon: ReactNode;
  tone: 'incident' | 'service';
  /** The few newest tickets of this kind. */
  tickets: Ticket[];
  /** How many of this kind there are in all. */
  total: number;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  onSelect: (ticket: Ticket) => void;
  /** Opens the full list of this kind. */
  onViewAll: () => void;
  emptyText: string;
}

/**
 * A short, uncrowded look at one kind of ticket: the newest few, with "View
 * all" to open the whole list when more is wanted.
 */
export function TicketPreview({
  title,
  icon,
  tone,
  tickets,
  total,
  loading,
  error,
  onRetry,
  onSelect,
  onViewAll,
  emptyText,
}: TicketPreviewProps) {
  const more = total > tickets.length;

  return (
    <section
      className={`panel preview preview--${tone}`}
      aria-label={title}
    >
      <header className="preview__head">
        <span className="preview__icon" aria-hidden="true">
          {icon}
        </span>
        <div className="preview__title">
          <h2>{title}</h2>
          <p>
            {loading && tickets.length === 0
              ? 'Loading…'
              : `${total} in total · showing the latest ${tickets.length}`}
          </p>
        </div>
        <button
          type="button"
          className="preview__all"
          onClick={onViewAll}
          disabled={total === 0}
          aria-label={`View all ${title.toLowerCase()}`}
        >
          View all{total > 0 ? ` (${total})` : ''}
          <ArrowRight size={15} aria-hidden="true" />
        </button>
      </header>

      {loading && tickets.length === 0 ? (
        <TableSkeleton rows={3} />
      ) : error && tickets.length === 0 ? (
        <ErrorState error={error} onRetry={onRetry} compact />
      ) : tickets.length === 0 ? (
        <p className="preview__empty">{emptyText}</p>
      ) : (
        <>
          <TicketTable tickets={tickets} onSelect={onSelect} />
          {more && (
            <footer className="preview__foot">
              <button type="button" className="link-button" onClick={onViewAll}>
                View all {total} {title.toLowerCase()}
              </button>
            </footer>
          )}
        </>
      )}
    </section>
  );
}
