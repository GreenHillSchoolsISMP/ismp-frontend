import { AlertTriangle, Wrench } from 'lucide-react';
import './TicketKindBadge.css';

export type TicketKindName = 'incident' | 'service';

interface TicketKindBadgeProps {
  kind: TicketKindName;
  /** A longer label for headings: "Service request" instead of "Service". */
  long?: boolean;
}

/**
 * Says whether a ticket is an incident or a service request. Every list that
 * can hold both uses this one badge, so the two always look the same.
 */
export function TicketKindBadge({ kind, long = false }: TicketKindBadgeProps) {
  const isIncident = kind === 'incident';
  const Icon = isIncident ? AlertTriangle : Wrench;
  const label = isIncident ? 'Incident' : long ? 'Service request' : 'Service';

  return (
    <span className={`kind-badge kind-badge--${kind}`} data-testid={`kind-badge-${kind}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {label}
    </span>
  );
}
