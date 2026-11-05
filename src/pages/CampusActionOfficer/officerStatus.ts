import type { RecentTicketStatus } from '../../types';

/** The only statuses a Campus Action Officer may set. */
export const OFFICER_STATUSES: RecentTicketStatus[] = ['In Progress', 'Pending', 'Resolved'];

export const MIN_RESOLUTION_SUMMARY = 10;

/** What the requester reads when the officer gives no note of their own. */
export const DEFAULT_STATUS_MESSAGE: Record<RecentTicketStatus, string> = {
  'In Progress': 'The officer is working on this ticket.',
  Pending: 'Work is on hold until the next step can happen.',
  Resolved: 'This ticket has been resolved.',
};

export const statusClass = (status: string) =>
  `gh-status ${status.toLowerCase().replace(' ', '')}`;

/** What people read for a status. Resolved waits for the requester to confirm. */
export const statusLabel = (status: string) =>
  status === 'Resolved' ? 'Resolved – Awaiting Confirmation' : status;
