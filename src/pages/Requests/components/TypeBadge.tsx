import { TicketKindBadge } from '../../../components/TicketKindBadge/TicketKindBadge';
import type { TicketKind } from '../requestTypes';

interface TypeBadgeProps {
  kind: TicketKind;
}

/** The incident or service badge of the My tickets list and the ticket page. */
export function TypeBadge({ kind }: TypeBadgeProps) {
  return <TicketKindBadge kind={kind} />;
}
