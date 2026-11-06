import type { VerifiedPublicReportTicket } from '../../api/publicTracking';
import type { Ticket, TicketAssignee } from '../../context/AppDataContext';
import type {
  TicketAttachment,
  TicketKind,
  TicketPerson,
  TicketStage,
  TicketUpdate,
  TicketView,
} from './types';

/**
 * The backend's own wording, folded onto the four tracker steps. "Awaiting
 * Info" and "Pending Parts" leave the work waiting on somebody, so they show
 * as on hold.
 */
const STAGE_ALIASES: Record<string, TicketStage> = {
  new: 'Reported',
  reported: 'Reported',
  received: 'Reported',
  submitted: 'Reported',
  open: 'Reported',
  'in progress': 'In progress',
  inprogress: 'In progress',
  progress: 'In progress',
  assigned: 'In progress',
  working: 'In progress',
  'in review': 'In progress',
  'on hold': 'On hold',
  hold: 'On hold',
  held: 'On hold',
  pending: 'On hold',
  'awaiting info': 'On hold',
  'awaiting information': 'On hold',
  'more information needed': 'On hold',
  'pending parts': 'On hold',
  resolved: 'Resolved',
  closed: 'Resolved',
  completed: 'Resolved',
  done: 'Resolved',
};

/** Every status the backend can send lands on one of the four steps. */
export function toTicketStage(raw: string): TicketStage {
  const key = normalizeStatus(raw);
  return STAGE_ALIASES[key] ?? 'Reported';
}

/**
 * The staff tracker has a fifth step, so a closed ticket stays closed instead
 * of being folded back onto Resolved.
 */
export function toStaffTicketStage(raw: string): TicketStage {
  if (normalizeStatus(raw) === 'closed') return 'Closed';
  return toTicketStage(raw);
}

function normalizeStatus(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
}

function cleanText(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

/**
 * Names are shown; ids are not. A numeric value means the API gave us the
 * category id instead of its name, so it is hidden rather than printed.
 */
function displayName(value: string | null | undefined): string | undefined {
  const trimmed = cleanText(value);
  if (!trimmed || /^\d+$/.test(trimmed)) return undefined;
  return trimmed;
}

/** Keeps only timestamps the browser can read, so no invalid dates are shown. */
function validIso(value: string | null | undefined): string | undefined {
  const trimmed = cleanText(value);
  if (!trimmed) return undefined;
  return Number.isNaN(new Date(trimmed).getTime()) ? undefined : trimmed;
}

/** INC tickets are incidents; REQ tickets are service requests. */
function kindFromTicketNumber(value: string): TicketKind | undefined {
  const number = value.trim();
  if (/^INC-/i.test(number)) return 'incident';
  if (/^REQ-/i.test(number)) return 'service';
  return undefined;
}

/**
 * The public tracking response → the shared view model. Priority, SLA, the
 * officer and the reporter's contact details are simply not read here, so
 * they can never reach the public card.
 */
export function fromPublicTrack(ticket: VerifiedPublicReportTicket): TicketView {
  const progress = cleanText(ticket.progressMessage);
  const lastUpdated = validIso(ticket.lastUpdated);
  const stageDates: Partial<Record<TicketStage, string>> = {};
  const dateMappings: [
    TicketStage,
    (keyof NonNullable<VerifiedPublicReportTicket['stageDates']>)[],
  ][] = [
    ['Reported', ['open']],
    ['In progress', ['in_progress']],
    ['On hold', ['pending', 'pending_parts']],
    ['Resolved', ['resolved', 'closed']],
  ];

  for (const [stage, sources] of dateMappings) {
    const dates = sources
      .map((source) => validIso(ticket.stageDates?.[source]))
      .filter((date): date is string => date !== undefined)
      .sort((left, right) => new Date(left).getTime() - new Date(right).getTime());
    if (dates[0]) stageDates[stage] = dates[0];
  }

  return {
    ticketNumber: cleanText(ticket.ticketNumber) ?? '',
    title: cleanText(ticket.title) ?? '',
    status: toTicketStage(ticket.status),
    kind: kindFromTicketNumber(ticket.ticketNumber),
    department: displayName(ticket.department),
    category: displayName(ticket.category),
    campus: displayName(ticket.campus),
    lastUpdated,
    stageDates,
    updates: ticket.updates?.length
      ? ticket.updates.map((update, index) => ({
          id: `public-${index}`,
          message: update.label,
          at: validIso(update.at),
        }))
      : progress
        ? [{ id: 'latest', message: progress, at: lastUpdated }]
        : [],
    attachments: [],
  };
}

/** A line of staff-side progress, as the ticket page already stores it. */
export interface StaffUpdateInput {
  id: string;
  message: string;
  author?: string;
  at?: string;
  createdAt?: string;
  internal?: boolean;
}

/**
 * Data the ticket page already holds beside the ticket itself: the officer
 * resolved through the category, the communication log, and any field a
 * future backend may add. Anything missing simply stays missing.
 */
export interface StaffTicketExtras {
  assignee?: TicketAssignee;
  department?: string;
  category?: string;
  priority?: string;
  reportedBy?: { name: string; role?: string };
  updates?: readonly StaffUpdateInput[];
  lastUpdated?: string;
  stageDates?: Partial<Record<TicketStage, string>>;
}

function toAssignee(assignee: TicketAssignee | undefined): TicketPerson | undefined {
  const name = cleanText(assignee?.name);
  if (!name) return undefined;
  return {
    name,
    role: cleanText(assignee?.role),
    department: displayName(assignee?.team),
  };
}

function toReporter(
  reporter: { name: string; role?: string } | undefined
): TicketPerson | undefined {
  const name = cleanText(reporter?.name);
  if (!name) return undefined;
  return { name, role: cleanText(reporter?.role) };
}

/** Oldest first while sorting; the view model is newest first. */
function timeOf(value: string | undefined): number {
  return value ? new Date(value).getTime() : 0;
}

function toUpdates(input: readonly StaffUpdateInput[] | undefined): TicketUpdate[] {
  const updates = (input ?? [])
    .map((update, index) => ({
      id: cleanText(update.id) ?? `update-${index}`,
      message: cleanText(update.message) ?? '',
      author: cleanText(update.author),
      at: validIso(update.at ?? update.createdAt),
      internal: update.internal,
    }))
    .filter((update) => update.message);

  updates.sort((left, right) => timeOf(left.at) - timeOf(right.at));
  return updates.reverse();
}

function toAttachments(ticket: Ticket): TicketAttachment[] {
  const attachments: TicketAttachment[] = [];
  for (const file of ticket.attachments ?? []) {
    const name = cleanText(file.name);
    if (!name) continue;
    attachments.push({
      name,
      size: file.size,
      type: cleanText(file.type),
    });
  }
  return attachments;
}

/**
 * The staff ticket → the shared view model. The category is always the name the
 * app already holds; without one it is omitted, never replaced by its id.
 */
export function fromStaffTicket(
  ticket: Ticket,
  extras: StaffTicketExtras = {}
): TicketView {
  const assignee = toAssignee(extras.assignee ?? ticket.assignee);
  const updates = toUpdates(extras.updates);
  const submittedAt = validIso(ticket.createdAt);
  const attachments = toAttachments(ticket);

  const stageDates: Partial<Record<TicketStage, string>> = {};
  if (submittedAt) stageDates.Reported = submittedAt;
  for (const [stage, value] of Object.entries(extras.stageDates ?? {})) {
    const at = validIso(value);
    if (at) stageDates[stage as TicketStage] = at;
  }

  return {
    ticketNumber: cleanText(ticket.id) ?? '',
    title: cleanText(ticket.title) ?? '',
    status: ticket.rawStatus
      ? toStaffTicketStage(ticket.rawStatus)
      : toTicketStage(ticket.status),
    kind: ticket.kind,
    stageDates: Object.keys(stageDates).length ? stageDates : undefined,
    department: displayName(extras.department) ?? assignee?.department,
    category:
      displayName(extras.category) ?? displayName(ticket.categoryName),
    subcategory: displayName(ticket.subcategory),
    campus: displayName(ticket.campus),
    location: cleanText(ticket.location),
    priority: cleanText(extras.priority),
    lastUpdated: validIso(extras.lastUpdated) ?? updates[0]?.at,
    submittedAt,
    requiredBy: validIso(ticket.requiredBy),
    description: cleanText(ticket.description),
    assignee,
    reportedBy: toReporter(extras.reportedBy),
    updates,
    attachments,
    attachmentCount: attachments.length || undefined,
  };
}
