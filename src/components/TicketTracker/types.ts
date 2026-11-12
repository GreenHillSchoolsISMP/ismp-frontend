/**
 * One ticket as the shared tracker draws it. The adapters decide what a page is
 * allowed to put in here; the component only shows what it is given.
 */

/** The five steps every tracker draws, in order: a ticket closes after it is resolved. */
export const TICKET_STAGES = [
  'Reported',
  'In progress',
  'On hold',
  'Resolved',
  'Closed',
] as const;

/** The public tracker draws the same five steps as the staff one. */
export const PUBLIC_TICKET_STAGES = TICKET_STAGES;

export type TicketStage = (typeof TICKET_STAGES)[number];

export type TicketKind = 'incident' | 'service';

/** A person the ticket is attached to, either the officer or the reporter. */
export interface TicketPerson {
  name: string;
  role?: string;
  department?: string;
  avatarUrl?: string;
}

/** A line of progress, shown on the Updates tab and as the latest update. */
export interface TicketUpdate {
  id: string;
  message: string;
  author?: string;
  at?: string;
  /** Internal notes stay on the staff side. */
  internal?: boolean;
}

export interface TicketAttachment {
  name: string;
  size?: number;
  type?: string;
}

export interface TicketView {
  ticketNumber: string;
  title: string;
  status: TicketStage;
  kind?: TicketKind;

  /** Only the reached steps that the API actually dated. */
  stageDates?: Partial<Record<TicketStage, string>>;

  department?: string;
  /** Always a name, never a numeric id. */
  category?: string;
  subcategory?: string;
  campus?: string;
  location?: string;
  priority?: string;
  lastUpdated?: string;
  submittedAt?: string;
  /** Staff only: the date the requester needs the work finished by. */
  requiredBy?: string;
  description?: string;

  assignee?: TicketPerson;
  reportedBy?: TicketPerson;

  /** Newest first. */
  updates: TicketUpdate[];
  attachments: TicketAttachment[];
  /** The backend's count when the file list itself is not available. */
  attachmentCount?: number;
}
