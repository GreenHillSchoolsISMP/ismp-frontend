import type { OfficerQueueItemDto } from '../../api/officer';
import type { SlaEscalationDto } from '../../api/escalations';

/**
 * One escalation, whichever endpoint answered it. The two backends describe an
 * escalation differently, so both are flattened into this shape before they
 * reach the page.
 */
export interface EscalationRow {
  /** Stable key for React, unique across both sources. */
  key: string;
  ticketNumber: string;
  title: string;
  /** Why it was escalated, ready to display. */
  reason: string;
  tier: number | null;
  raisedAt: string;
  dueAt: string | null;
  /** The incident status as the backend labels it. */
  status: string;
  acknowledged: boolean;
  /** Who accepted it; `null` when nobody has, or the source does not say. */
  acknowledgedById: number | null;
  /** When the assignee accepted it; only the queue endpoint says. */
  acceptedAt: string | null;
  /**
   * The escalation id when the viewer may acknowledge it through
   * `POST /technician/sla-escalations/<pk>/acknowledge/`. `null` when the row
   * came from the department queue instead.
   */
  escalationId: number | null;
    /** The ticket's campus; empty when the source does not say. */
  campus: string;
  /** What the person wrote for a manual escalation; empty otherwise. */
  note: string;
  /** Who escalated it by hand; empty for automatic escalations. */
  escalatedBy: string;
}

const DASH = '—';

/** `04 Nov 2026, 09:30`, or `—` when the backend sends nothing usable. */
export const formatMoment = (value: string | null | undefined): string => {
  if (!value) return DASH;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return DASH;
  return parsed.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

/** A row from `GET /technician/sla-escalations/`. */
export const fromSlaEscalation = (escalation: SlaEscalationDto): EscalationRow => ({
  key: `sla-${escalation.id}`,
  ticketNumber: escalation.incident_ticket_number,
  title: escalation.incident_title,
  reason: escalation.reason || DASH,
  tier: escalation.tier ?? null,
  raisedAt: escalation.created_at,
  dueAt: escalation.sla_due_at,
  status: escalation.incident_status,
  acknowledged: escalation.acknowledged,
  acknowledgedById: escalation.acknowledged_by_id ?? null,
  acceptedAt: null,
  escalationId: escalation.id,
  campus: escalation.incident_campus,
  note: escalation.note,
  escalatedBy: escalation.escalated_by_name,
});

const isEscalated = (ticket: OfficerQueueItemDto) =>
  ticket.current_escalation_tier !== null &&
  ticket.current_escalation_tier !== undefined;

/**
 * A row from `GET /technician/queue/`. Only tickets that carry an escalation
 * tier are escalations; the queue answers every ticket in scope.
 */
export const fromQueueItem = (ticket: OfficerQueueItemDto): EscalationRow | null => {
  if (!isEscalated(ticket)) return null;
  const history = ticket.escalation_history ?? [];
  const latest = history[history.length - 1];
  return {
    key: `queue-${ticket.ticket_number}`,
    ticketNumber: ticket.ticket_number,
    title: ticket.title,
    reason: latest?.reason || DASH,
    tier: ticket.current_escalation_tier,
    raisedAt: latest?.created_at ?? ticket.created_at,
    dueAt: ticket.required_by,
    status: ticket.state_label || ticket.status,
    acknowledged: false,
    acknowledgedById: null,
    acceptedAt: ticket.accepted_at ?? null,
    escalationId: null,
    campus: '',
    note: '',
    escalatedBy: '',
  };
};

/** Newest escalation first: the supervisor's queue is ordered that way too. */
export const sortEscalations = (rows: EscalationRow[]): EscalationRow[] =>
  [...rows].sort((a, b) => {
    const left = new Date(a.raisedAt).getTime();
    const right = new Date(b.raisedAt).getTime();
    if (Number.isNaN(left) || Number.isNaN(right)) return 0;
    return right - left;
  });
