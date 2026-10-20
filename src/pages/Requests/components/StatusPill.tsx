import type { TicketStatus } from '../requestTypes';
import { STATUS_LABELS } from '../requestFormat';

interface StatusPillProps {
  status: TicketStatus;
  compact?: boolean;
}

export function StatusPill({ status, compact = false }: StatusPillProps) {
  return (
    <span
      className={`status-pill status-pill--${status}${
        compact ? ' status-pill--compact' : ''
      }`}
    >
      <span className="status-pill__dot" aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  );
}
