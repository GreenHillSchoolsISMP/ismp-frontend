export type TicketKind = 'incident' | 'service';

/**
 * The full request lifecycle.
 *
 * Service requests move through an approval gate (submitted → pending-approval
 * → approved / rejected) before work starts. Incidents skip the approval gate
 * and go straight to review, but share the same union so the table and filters
 * can treat both kinds identically.
 */
export type TicketStatus =
  | 'submitted'
  | 'pending-approval'
  | 'approved'
  | 'rejected'
  | 'in-progress'
  | 'reopened'
  | 'completed'
  | 'closed';

export type TicketPriority = 'P1' | 'P2' | 'P3' | 'P4';

/**
 * The officer handling the ticket. Only built from fields the backend really
 * returns (the tracking payload for the requester or queue staff), so it stays
 * absent while the history and detail payloads omit the assignment.
 */
export interface TicketAssignee {
  name: string;
  initials: string;
  team?: string;
}

export interface TicketRequester {
  name: string;
  email: string;
  department: string;
}

/** One entry in the ticket's history, shown in the detail page. */
export interface TicketUpdate {
  at: string;
  label: string;
  note?: string;
}

/** Set when the user has to do something before the request can progress. */
export interface ActionRequired {
  message: string;
  cta: string;
}

export interface TicketAttachment {
  id: string;
  name: string;
  sizeKb: number;
  url?: string;
  contentType?: string;
}

export type ApprovalState = 'pending' | 'approved' | 'rejected';

/** The approval gate a service request passes through. */
export interface TicketApproval {
  state: ApprovalState;
  /** Name of the approver, when the backend sends one. */
  approver?: string;
  /** The approver's role, when the backend sends one. */
  role?: string;
  decidedAt?: string;
  comment?: string;
}

export interface Ticket {
  id: string;
  kind: TicketKind;
  title: string;
  category: string;
  /** Catalogue service name, for service requests. */
  service?: string;
  /** Location entered for a service request, when the form provided one. */
  serviceLocation?: string;
  /** Answers to the configurable questions shown on a service request form. */
  serviceDetails?: Record<string, unknown>;
  location: string;
  status: TicketStatus;
  priority: TicketPriority;
  requestedAt: string;
  lastUpdatedAt: string;
  /** Date the requester asked for the work to be finished. */
  requiredBy?: string;
  /** Omitted until the payload names the officer handling the ticket. */
  assignee?: TicketAssignee;
  /** `false` only when the backend states the ticket has no assignee yet. */
  isAssigned?: boolean;
  requester: TicketRequester;
  description: string;
  approval?: TicketApproval;
  /** Set when the request was completed, cancelled or rejected with a reason. */
  resolution?: string;
  /** Why the request was declined, when it was. */
  declineReason?: string;
  actionRequired?: ActionRequired;
  /**
   * Files actually returned by the backend. The API exposes a count only, so
   * this is empty while `attachmentCount` can still be greater than zero.
   */
  attachments: TicketAttachment[];
  /** Number of files the backend reports, even when they cannot be listed. */
  attachmentCount?: number;
  timeline: TicketUpdate[];
}

/** Everything the list endpoint accepts. Mirrors the backend query params. */
export interface TicketQuery {
  kind: 'all' | TicketKind;
  status: 'all' | TicketStatus;
  priority: 'all' | TicketPriority;
  search: string;
  needsAction: boolean;
  page: number;
  pageSize: number;
  /** 'all' asks the backend for everyone's tickets (administrators only). */
  scope?: 'mine' | 'all';
}

/** A single page of request history. */
export interface TicketPage {
  items: Ticket[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** A page of results plus the counts used by the summary tiles. */
export interface TicketListResult extends TicketPage {
  counts: TicketCounts;
}

export interface TicketCounts {
  all: number;
  awaiting: number;
  inProgress: number;
  completed: number;
  closed: number;
  needsAction: number;
}
