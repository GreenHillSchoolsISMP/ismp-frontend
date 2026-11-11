import type { OfficerQueueState, OfficerStatusChoice } from '../../api/officer';
import type { RecentTicketStatus } from '../../types';

/** The only statuses a Campus Action Officer may set. */
export const OFFICER_STATUSES: RecentTicketStatus[] = ['In Progress', 'Pending', 'Resolved'];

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
  PENDING: 'Pending',
  PENDING_PARTS: 'Pending',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Resolved',
};

const OFFICER_STATUS_BY_STATE: Record<OfficerQueueState, RecentTicketStatus> = {
  OPEN: 'Pending',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  CLOSED: 'Resolved',
};

/** The officer-facing status of a queue row, from its backend status. */
export const officerStatus = (
  backendStatus: string,
  state: OfficerQueueState,
): RecentTicketStatus =>
  OFFICER_STATUS_BY_BACKEND_STATUS[backendStatus] ?? OFFICER_STATUS_BY_STATE[state] ?? 'Pending';

/**
 * The status body the PATCH endpoint expects. "Pending" is the officer word
 * for a ticket on hold, which the backend calls PENDING_PARTS and guards with
 * a mandatory hold reason.
 */
const BACKEND_STATUS_BY_OFFICER_STATUS: Record<RecentTicketStatus, OfficerStatusChoice> = {
  'In Progress': 'IN_PROGRESS',
  Pending: 'PENDING_PARTS',
  Resolved: 'RESOLVED',
};

export const backendStatusFor = (status: RecentTicketStatus): OfficerStatusChoice =>
  BACKEND_STATUS_BY_OFFICER_STATUS[status];

export const statusClass = (status: string) =>
  `gh-status ${status.toLowerCase().replace(' ', '')}`;

/** What people read for a status. Resolved waits for the requester to confirm. */
export const statusLabel = (status: string, closed = false) => {
  if (closed) return 'Closed';
  return status === 'Resolved' ? 'Resolved – Awaiting Confirmation' : status;
};
