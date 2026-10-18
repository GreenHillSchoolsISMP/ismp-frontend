import { AlertTriangle, Wrench } from 'lucide-react';
import type { TicketKind } from '../requestTypes';

interface TypeBadgeProps {
  kind: TicketKind;
}

export function TypeBadge({ kind }: TypeBadgeProps) {
  const isIncident = kind === 'incident';
  const Icon = isIncident ? AlertTriangle : Wrench;

  return (
    <span className={`type-badge type-badge--${kind}`}>
      <Icon size={13} strokeWidth={2} aria-hidden="true" />
      {isIncident ? 'Incident' : 'Service'}
    </span>
  );
}
