import { DEFAULT_CAMPUS } from '../data/mockData';
import type { Priority, RecentTicket, RecentTicketStatus, Technician } from '../types';
import { toCsv } from './csv';
import { UNASSIGNED } from './incidentFilters';
import { createSavedFilterStore } from './savedFilters';

export interface TicketFilters {
  search: string;
  status: 'all' | RecentTicketStatus;
  priority: 'all' | Priority;
  department: 'all' | string;
  campus: 'all' | string;
  /** A technician id, `UNASSIGNED`, or `all`. */
  assignee: 'all' | string;
  escalatedOnly: boolean;
}

export const DEFAULT_TICKET_FILTERS: TicketFilters = {
  search: '',
  status: 'all',
  priority: 'all',
  department: 'all',
  campus: 'all',
  assignee: 'all',
  escalatedOnly: false,
};

export const ticketFilterStore = createSavedFilterStore(
  'ismp.saved-ticket-filters',
  DEFAULT_TICKET_FILTERS
);

export function hasActiveTicketFilters(filters: TicketFilters): boolean {
  return (Object.keys(DEFAULT_TICKET_FILTERS) as (keyof TicketFilters)[]).some((key) =>
    key === 'search' ? filters.search.trim() !== '' : filters[key] !== DEFAULT_TICKET_FILTERS[key]
  );
}

function assigneeOf(ticket: RecentTicket, technicians: Technician[]): string {
  return technicians.find((t) => t.id === ticket.assigneeId)?.name ?? 'Unassigned';
}

export function filterTickets(
  tickets: RecentTicket[],
  filters: TicketFilters,
  technicians: Technician[]
): RecentTicket[] {
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);

  return tickets.filter((ticket) => {
    if (filters.status !== 'all' && ticket.status !== filters.status) return false;
    if (filters.priority !== 'all' && ticket.priority !== filters.priority) return false;
    if (filters.department !== 'all' && ticket.department !== filters.department) return false;
    if (filters.campus !== 'all' && ticket.campus !== filters.campus) return false;
    if (filters.escalatedOnly && !ticket.escalated) return false;
    if (filters.assignee === UNASSIGNED && ticket.assigneeId) return false;
    if (
      filters.assignee !== 'all' &&
      filters.assignee !== UNASSIGNED &&
      ticket.assigneeId !== filters.assignee
    ) {
      return false;
    }
    if (words.length === 0) return true;
    const haystack = [
      ticket.id,
      ticket.title,
      ticket.description,
      ticket.department,
      ticket.campus || DEFAULT_CAMPUS,
      ticket.reportedBy,
      assigneeOf(ticket, technicians),
    ]
      .join(' ')
      .toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}

export const TICKET_EXPORT_HEADERS = [
  'ID',
  'Title',
  'Description',
  'Department',
  'Campus',
  'Priority',
  'Status',
  'Reported by',
  'Reported on',
  'Assignee',
  'Escalated',
];

export function ticketsToCsv(tickets: RecentTicket[], technicians: Technician[]): string {
  return toCsv([
    TICKET_EXPORT_HEADERS,
    ...tickets.map((ticket) => [
      ticket.id,
      ticket.title.trim(),
      ticket.description,
      ticket.department,
      ticket.campus,
      ticket.priority,
      ticket.status,
      ticket.reportedBy,
      ticket.reportedOn,
      assigneeOf(ticket, technicians),
      ticket.escalated ? 'Yes' : 'No',
    ]),
  ]);
}
