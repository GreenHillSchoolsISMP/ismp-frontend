import type {
  OfficerAllocationDto,
  OfficerAssignmentDto,
  OfficerQueueDetailDto,
  RequestStage,
  OfficerQueueItemDto,
  OfficerStatusResultDto,
  OfficerSuggestionDto,
  OfficerQueueState,
  TicketKind,
  WorkNoteDto,
} from '../../api/officer';
import type { Priority, RecentTicketStatus } from '../../types';
import type { TicketRoutingSummary } from '../../utils/ticketRouting';
import { formatRelative } from '../../utils/format';
import { officerStatus, ticketAwaitsConfirmation, ticketIsClosed } from './officerStatus';

const PRIORITY_BY_CODE: Record<string, Priority> = {
  P1: 'Critical',
  P2: 'High',
  P3: 'Medium',
  P4: 'Low',
};

/**
 * A queue ticket as the officer page renders it. The backend speaks in codes
 * and snake_case; everything below is display-ready.
 */
export interface OfficerQueueRow {
  id: string;
  kind: TicketKind;
  title: string;
  description?: string;
  department: string;
  campus: string;
  /** The school the report was made for; empty when none. */
  school?: string;
  /** Service requests carry no priority, so this can be null. */
  priority: Priority | null;
  status: RecentTicketStatus;
  reportedBy: string;
  reportedOn: string;
  createdAt: string;
  assigneeId?: string;
  assigneeName?: string;
  escalated?: boolean;
  /** The publisher status, kept for the status controls. */
  backendStatus: string;
  state: OfficerQueueState;
  stateLabel: string;
  closed: boolean;
  /** Resolved and not closed yet: the requester still has to answer. */
  awaitingConfirmation: boolean;
  /** True once an officer is assigned *and* has accepted the ticket. */
  pickedUp: boolean;
  acceptedAt: string | null;
  autoAssigned: boolean;
  suggestedForMe: boolean;
  suggestedFor: OfficerSuggestionDto[];
  campusId: number | null;
  departmentId: number | null;
  category: string;
  subcategory: string;
  location: string;
  requiredBy: string | null;
  routingReason: string;
  closureDeadlineAt: string | null;
  ageDays: number;
  escalationTier: number | null;
  /** A service request's own answers, as the requester filled them in. */
  details: OfficerQueueDetailDto[];
  /** A service request's delivery stage. Null for an incident. */
  lifecycle: RequestStage | null;
  approvedAt: string | null;
  providedAt: string | null;
  declinedAt: string | null;
  declineReason: string;
  /** What this request has set aside from the register, if anything. */
  allocation: OfficerAllocationDto | null;
  /** Only known after this session resolves the ticket; the queue API omits it. */
  resolutionSummary?: string;
}

export const toOfficerQueueRow = (item: OfficerQueueItemDto): OfficerQueueRow => {
  const row: OfficerQueueRow = {
    id: item.ticket_number,
    kind: item.kind,
    title: item.title,
    department: item.department,
    campus: item.campus,
    school: item.school ?? '',
    priority: item.priority ? PRIORITY_BY_CODE[item.priority] ?? null : null,
    status: officerStatus(item.status, item.state),
    reportedBy: item.reported_by,
    reportedOn: formatRelative(item.created_at),
    createdAt: item.created_at,
    backendStatus: item.status,
    state: item.state,
    stateLabel: item.state_label,
    closed: ticketIsClosed(item),
    awaitingConfirmation: ticketAwaitsConfirmation(item),
    pickedUp: item.picked_up,
    acceptedAt: item.accepted_at,
    autoAssigned: item.auto_assigned,
    suggestedForMe: item.suggested_for_me,
    suggestedFor: item.suggested_for ?? [],
    campusId: item.campus_id,
    departmentId: item.department_id,
    category: item.category,
    subcategory: item.subcategory,
    location: item.location,
    requiredBy: item.required_by,
    routingReason: item.routing_reason,
    closureDeadlineAt: item.closure_deadline_at ?? null,
    ageDays: item.age_days,
    escalationTier: item.current_escalation_tier,
    details: item.details ?? [],
    lifecycle: item.lifecycle ?? null,
    approvedAt: item.approved_at ?? null,
    providedAt: item.provided_at ?? null,
    declinedAt: item.declined_at ?? null,
    declineReason: item.decline_reason ?? '',
    allocation: item.allocation ?? null,
  };

  if (item.assigned_to_id !== null && item.assigned_to_id !== undefined) {
    row.assigneeId = String(item.assigned_to_id);
    row.assigneeName = item.assigned_to_name;
  }
  row.escalated = (item.current_escalation_tier ?? 0) > 0;
  return row;
};

/**
 * The resolver line of the detail page. The backend already decided who holds
 * or should hold the ticket, so nothing is guessed in the browser.
 */
export const officerRouting = (row: OfficerQueueRow): TicketRoutingSummary => {
  if (row.assigneeName) {
    return {
      resolverId: row.assigneeId,
      resolverName: row.assigneeName,
      state: 'Assigned',
      reason:
        row.routingReason ||
        (row.pickedUp
          ? `Accepted into the ${row.campus} · ${row.department} queue.`
          : `Assigned in the ${row.campus} · ${row.department} queue and waiting to be accepted.`),
    };
  }
  if (row.suggestedFor.length > 0) {
    return {
      resolverName: row.suggestedFor.map((item) => item.name).join(', '),
      state: 'Suggested',
      reason: row.routingReason || 'Suggested by the routing rules for this campus department.',
    };
  }
  return {
    resolverName: '',
    state: 'Unassigned',
    reason: row.routingReason || 'No eligible resolver is available for this ticket.',
  };
};

/** Applies an assign-to-me/accept answer to the row it changed. */
export const withAssignment = (
  row: OfficerQueueRow,
  assignment: OfficerAssignmentDto,
): OfficerQueueRow => ({
  ...row,
  backendStatus: assignment.status,
  status: officerStatus(assignment.status, row.state),
  acceptedAt: assignment.accepted_at,
  pickedUp: Boolean(assignment.assigned_to_id && assignment.accepted_at),
  assigneeId: assignment.assigned_to_id === null ? undefined : String(assignment.assigned_to_id),
  assigneeName: assignment.assigned_to_name || row.assigneeName,
  autoAssigned: false,
  suggestedForMe: false,
});

/**
 * The delivery stage of a request after its status changed by hand, worked out
 * the way the backend does: from what was recorded on it.
 */
const stageAfterStatus = (row: OfficerQueueRow, status: string): RequestStage | null => {
  if (row.kind !== 'service') return null;
  if (row.declinedAt) return 'declined';
  if (status === 'RESOLVED' || status === 'CLOSED') return 'completed';
  if (row.providedAt) return 'provided';
  if (row.approvedAt) return 'approved';
  return 'pending';
};

/** Applies a status-update answer to the row it changed. */
export const withStatusResult = (
  row: OfficerQueueRow,
  result: OfficerStatusResultDto,
): OfficerQueueRow => ({
  ...row,
  lifecycle: stageAfterStatus(row, result.status),
  backendStatus: result.status,
  status: officerStatus(result.status, row.state),
  stateLabel: result.status_label,
  closed: result.status === 'CLOSED',
  awaitingConfirmation: result.status === 'RESOLVED',
  closureDeadlineAt: result.closure_deadline_at ?? row.closureDeadlineAt,
  resolutionSummary: result.resolution_summary ?? row.resolutionSummary,
});

/** An internal note, ready to render. */
export interface OfficerWorkNote {
  id: string;
  body: string;
  author: string;
  createdAt: string;
}

export const workNoteFromDto = (note: WorkNoteDto): OfficerWorkNote => ({
  id: String(note.id),
  body: note.body,
  author: note.author_name || 'Team member',
  createdAt: note.created_at,
});

/** "Reserved: 3 × Projectors (AST-004)": what a request has set aside. */
export const stockLine = (allocation: OfficerAllocationDto): string => {
  const what = `${allocation.quantity} × ${allocation.resource} (${allocation.code})`;
  const state = {
    RESERVED: 'Reserved',
    ISSUED: allocation.bookable ? 'Booked' : 'Out on loan',
    RETURNED: allocation.bookable ? 'Finished' : 'Returned',
    RELEASED: 'Released',
  }[allocation.status];
  const condition =
    allocation.status === 'RETURNED' && allocation.condition && !allocation.bookable
      ? ` · ${{ GOOD: 'came back good', DAMAGED: 'came back damaged', LOST: 'lost' }[allocation.condition] ?? ''}`
      : '';
  const over = allocation.over_capacity ? ' · approved over capacity' : '';
  return `${state}: ${what}${condition}${over}`;
};

/**
 * An answer from the request form as a person reads it. A date and time is
 * stored as 2026-12-03T11:00; it is shown as "3 Dec 2026, 11:00 AM".
 */
export function formatAnswer(detail: { type: string; value: string }): string {
  const value = detail.value;
  if (!value) return value;
  if (detail.type === 'datetime-local' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value)) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
    }
  }
  if (detail.type === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const date = new Date(`${value}T00:00:00`);
    if (!Number.isNaN(date.getTime())) return date.toLocaleDateString([], { dateStyle: 'medium' });
  }
  return value;
}
