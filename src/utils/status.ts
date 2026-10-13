/**
 * The canonical lifecycle a request moves through.
 *
 * Both incidents and service requests use this vocabulary. The Django backend
 * exposes the same strings as its `status` field choices, so keep them in sync
 * (see `src/api/types.ts` for the API-side copy).
 */
export const TICKET_STATUSES = [
  'Submitted',
  'Pending Approval',
  'Approved',
  'Rejected',
  'In Progress',
  'Completed',
] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];

/** Statuses that end the lifecycle — nothing further will happen. */
export const CLOSED_STATUSES: readonly TicketStatus[] = ['Completed', 'Rejected'];

/** `'In Progress'` -> `'in-progress'`, for `status-pill--*` class names. */
export function statusModifier(status: string): string {
  return status.toLowerCase().replace(/\s+/g, '-');
}

/** True while the request is still being worked on. */
export function isOpenStatus(status: TicketStatus): boolean {
  return !CLOSED_STATUSES.includes(status);
}

/** Narrow an arbitrary string (e.g. from the API) to a known status. */
export function isTicketStatus(value: unknown): value is TicketStatus {
  return (
    typeof value === 'string' &&
    (TICKET_STATUSES as readonly string[]).includes(value)
  );
}
