import type { RecentTicket, RecentTicketStatus } from '../types';
import { createLocalStore, isRecord } from './localStore';

/**
 * Where a ticket stands once a Campus Action Officer has picked it up. Kept
 * apart from the seed tickets so requesters and supervisors read the same
 * status the officer set.
 */
export interface TicketProgress {
  ticketId: string;
  status: RecentTicketStatus;
  /** Status the ticket held before the current one, for the audit trail. */
  previousStatus?: RecentTicketStatus;
  assigneeId?: string;
  routingReason?: string;
  /** Shown to the requester once the ticket is resolved. */
  resolutionSummary?: string;
  updatedAt: string;
}

const STATUSES: RecentTicketStatus[] = ['Pending', 'Reopened', 'In Progress', 'Resolved', 'Closed'];

const isProgress = (value: unknown): value is TicketProgress =>
  isRecord(value) &&
  typeof value.ticketId === 'string' &&
  STATUSES.includes(value.status as RecentTicketStatus) &&
  (value.previousStatus === undefined ||
    STATUSES.includes(value.previousStatus as RecentTicketStatus)) &&
  (value.assigneeId === undefined || typeof value.assigneeId === 'string') &&
  (value.routingReason === undefined || typeof value.routingReason === 'string') &&
  (value.resolutionSummary === undefined ||
    typeof value.resolutionSummary === 'string') &&
  typeof value.updatedAt === 'string';

const store = createLocalStore<TicketProgress>('ismp.ticket-progress', isProgress);

export const useTicketProgress = store.useItems;

export function saveTicketProgress(
  ticket: Pick<RecentTicket, 'id' | 'status' | 'assigneeId'>,
  patch: Partial<Omit<TicketProgress, 'ticketId' | 'updatedAt'>>
): void {
  const all = store.getSnapshot();
  const current = all.find((entry) => entry.ticketId === ticket.id);
  const statusBefore = current?.status ?? ticket.status;
  const statusChanged =
    patch.status !== undefined && patch.status !== statusBefore;

  const next: TicketProgress = {
    ticketId: ticket.id,
    status: current?.status ?? ticket.status,
    assigneeId: current?.assigneeId ?? ticket.assigneeId,
    resolutionSummary: current?.resolutionSummary,
    ...patch,
    previousStatus: statusChanged ? statusBefore : current?.previousStatus,
    updatedAt: new Date().toISOString(),
  };
  store.save([...all.filter((entry) => entry.ticketId !== ticket.id), next]);
}

export type OfficerTicket = RecentTicket & {
  resolutionSummary?: string;
  routingReason?: string;
};

/** Layers the officer's changes over a ticket. */
export function withProgress(
  ticket: RecentTicket,
  progress: TicketProgress[]
): OfficerTicket {
  const entry = progress.find((item) => item.ticketId === ticket.id);
  if (!entry) return ticket;
  return {
    ...ticket,
    // A closed or reopened ticket keeps the status the server gave it: a stored
    // progress entry must not overwrite it.
    status: ticket.closed
      ? 'Closed'
      : ticket.status === 'Reopened'
        ? 'Reopened'
        : entry.status,
    assigneeId: entry.assigneeId,
    routingReason: entry.routingReason,
    resolutionSummary: entry.resolutionSummary,
  };
}
