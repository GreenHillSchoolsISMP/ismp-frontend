import type {
  ApprovalState,
  Ticket,
  TicketKind,
  TicketPriority,
  TicketStatus,
} from './requestTypes';

const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatDateTime(iso: string): string {
  return dateTimeFormatter.format(new Date(iso));
}

export function formatRelativeTime(iso: string): string {
  const deltaMs = Date.now() - Date.parse(iso);
  const minutes = Math.round(deltaMs / 60_000);

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;

  const days = Math.round(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days} days ago`;

  return formatDate(iso);
}

export function formatFileSize(sizeKb: number): string {
  if (sizeKb < 1024) return `${Math.round(sizeKb)} KB`;
  return `${(sizeKb / 1024).toFixed(1)} MB`;
}

export const STATUS_LABELS: Record<TicketStatus, string> = {
  submitted: 'Submitted',
  'pending-approval': 'Pending approval',
  approved: 'Approved',
  rejected: 'Rejected',
  'in-progress': 'In progress',
  reopened: 'Reopened',
  completed: 'Completed',
  closed: 'Closed',
};

/** Order used by the status filter dropdown. */
export const STATUS_ORDER: TicketStatus[] = [
  'submitted',
  'pending-approval',
  'approved',
  'in-progress',
  'completed',
  'closed',
  'rejected',
];

/** Statuses that mean "no further work will happen". */
export const TERMINAL_STATUSES: TicketStatus[] = [
  'completed',
  'closed',
  'rejected',
];

export function isTerminalStatus(status: TicketStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

/** Does this request still need something from the reporter? */
export function needsReporterAction(ticket: Ticket): boolean {
  return Boolean(ticket.actionRequired) && !isTerminalStatus(ticket.status);
}

/** Statuses grouped into the summary tiles. */
export const AWAITING_STATUSES: TicketStatus[] = [
  'submitted',
  'pending-approval',
];
export const IN_PROGRESS_STATUSES: TicketStatus[] = ['approved', 'in-progress'];

export function kindLabel(kind: TicketKind): string {
  return kind === 'incident' ? 'Incident' : 'Service request';
}

export function priorityLabel(priority: TicketPriority): string {
  switch (priority) {
    case 'P1':
      return 'P1 · Critical';
    case 'P2':
      return 'P2 · High';
    case 'P3':
      return 'P3 · Medium';
    default:
      return 'P4 · Low';
  }
}

/** CSS modifier for the priority chip. */
export function priorityModifier(priority: TicketPriority): string {
  return priority.toLowerCase();
}

export const APPROVAL_LABELS: Record<ApprovalState, string> = {
  pending: 'Awaiting approval',
  approved: 'Approved',
  rejected: 'Rejected',
};
