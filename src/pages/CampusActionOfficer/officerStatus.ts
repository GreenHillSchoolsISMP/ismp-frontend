import type { OfficerQueueState, OfficerStatusChoice } from '../../api/officer';
import type { RecentTicketStatus } from '../../types';

/**
 * The statuses an officer sets by hand. Closed is not one of them: a ticket
 * closes when the requester confirms it or when 48 hours pass.
 */
export type OfficerStatus = Exclude<RecentTicketStatus, 'Closed' | 'Reopened'>;

export const OFFICER_STATUSES: OfficerStatus[] = ['In Progress', 'Pending', 'Resolved'];

export const MIN_RESOLUTION_SUMMARY = 10;

/**
 * The backend knows more statuses than the officer queue shows (`PENDING`,
 * `PENDING_APPROVAL`, `PENDING_PARTS`, ...). Everything that is not being
 * worked on or finished reads as Pending here.
 */
const OFFICER_STATUS_BY_BACKEND_STATUS: Record<string, RecentTicketStatus> = {
  SUBMITTED: 'Pending',
  PENDING_APPROVAL: 'Pending',
  OPEN: 'Pending',
  REOPENED: 'Reopened',
  PENDING: 'Pending',
  PENDING_PARTS: 'Pending',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

const OFFICER_STATUS_BY_STATE: Record<OfficerQueueState, RecentTicketStatus> = {
  OPEN: 'Pending',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Closed',
};

/** The officer-facing status of a queue row, from its backend status. */
export const officerStatus = (
  backendStatus: string,
  state: OfficerQueueState,
): RecentTicketStatus =>
  OFFICER_STATUS_BY_BACKEND_STATUS[backendStatus] ?? OFFICER_STATUS_BY_STATE[state] ?? 'Pending';

/** The bit of a queue row that says whether the ticket is closed. */
export interface ClosureSource {
  status: string;
  state: OfficerQueueState;
  /** Sent by the backend; older payloads are read from the status instead. */
  closed?: boolean;
  awaiting_confirmation?: boolean;
}

/**
 * True once the ticket is closed, whoever closed it. Every label reads this,
 * so no screen can call a closed ticket "awaiting confirmation".
 */
export const ticketIsClosed = (ticket: ClosureSource): boolean =>
  ticket.closed ?? officerStatus(ticket.status, ticket.state) === 'Closed';

/**
 * Resolved, and the requester has not answered yet. False for a closed ticket
 * even when a stale payload still says RESOLVED.
 */
export const ticketAwaitsConfirmation = (ticket: ClosureSource): boolean =>
  !ticketIsClosed(ticket) &&
  (ticket.awaiting_confirmation ?? officerStatus(ticket.status, ticket.state) === 'Resolved');

/**
 * The status body the PATCH endpoint expects. "Pending" is the officer word
 * for a ticket on hold, which the backend calls PENDING_PARTS and guards with
 * a mandatory hold reason.
 */
const BACKEND_STATUS_BY_OFFICER_STATUS: Record<OfficerStatus, OfficerStatusChoice> = {
  'In Progress': 'IN_PROGRESS',
  Pending: 'PENDING_PARTS',
  Resolved: 'RESOLVED',
};

export const backendStatusFor = (status: OfficerStatus): OfficerStatusChoice =>
  BACKEND_STATUS_BY_OFFICER_STATUS[status];

export const statusClass = (status: string) =>
  `gh-status ${status.toLowerCase().replace(' ', '')}`;

/**
 * What people read for a status. Resolved waits for the requester to confirm.
 * A service request is not "resolved", it is completed, so it says that.
 */
export const statusLabel = (status: string, closed = false, kind?: 'incident' | 'service') => {
  if (closed || status === 'Closed') return 'Closed';
  if (status !== 'Resolved') return status;
  return kind === 'service' ? 'Completed – Awaiting Confirmation' : 'Resolved – Awaiting Confirmation';
};
