import type { Ticket, TicketCounts, TicketQuery } from './requestTypes';
import {
  AWAITING_STATUSES,
  IN_PROGRESS_STATUSES,
  needsReporterAction,
} from './requestFormat';

/** "all" plus every individual status, used by the summary tiles. */
export const AWAITING = AWAITING_STATUSES;
export const IN_PROGRESS = IN_PROGRESS_STATUSES;

export interface FilterOptions {
  ignoreStatus?: boolean;
  ignorePriority?: boolean;
  ignoreAction?: boolean;
  ignoreSearch?: boolean;
}

/**
 * Pure filter predicate shared by the mock API and the HTTP adapter so both
 * behave identically for search, priority and "needs action".
 */
export function matchesTicket(
  ticket: Ticket,
  query: TicketQuery,
  options: FilterOptions = {}
): boolean {
  if (query.kind !== 'all' && ticket.kind !== query.kind) return false;

  if (!options.ignoreStatus && query.status !== 'all') {
    if (ticket.status !== query.status) return false;
  }

  if (!options.ignorePriority && query.priority !== 'all') {
    if (ticket.priority !== query.priority) return false;
  }

  if (
    !options.ignoreAction &&
    query.needsAction &&
    !needsReporterAction(ticket)
  ) {
    return false;
  }

  const needle = options.ignoreSearch ? '' : query.search.trim().toLowerCase();
  if (!needle) return true;

  return [
    ticket.id,
    ticket.title,
    ticket.category,
    ticket.location,
    ticket.assignee?.name ?? '',
    ticket.requester.name,
  ].some((value) => value.toLowerCase().includes(needle));
}

export function summariseTickets(tickets: Ticket[]): TicketCounts {
  return {
    all: tickets.length,
    awaiting: tickets.filter((ticket) =>
      AWAITING.includes(ticket.status)
    ).length,
    inProgress: tickets.filter((ticket) =>
      IN_PROGRESS.includes(ticket.status)
    ).length,
    completed: tickets.filter((ticket) => ticket.status === 'completed').length,
    rejected: tickets.filter((ticket) => ticket.status === 'rejected').length,
    needsAction: tickets.filter(needsReporterAction).length,
  };
}

export function sortByRequestedDesc(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort(
    (a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt)
  );
}

/** Slice a fully filtered list into a single page. */
export function paginate(
  tickets: Ticket[],
  page: number,
  pageSize: number
): { items: Ticket[]; page: number; totalPages: number; total: number } {
  const total = tickets.length;
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * safeSize;

  return {
    items: tickets.slice(start, start + safeSize),
    page: safePage,
    totalPages,
    total,
  };
}
