/**
 * Looking a report up without an account: the ticket number, which five steps
 * the tracker shows, and the limits that slow down anyone guessing numbers.
 */

/** The shape of the ticket numbers the backend mints. */
export const TICKET_EXAMPLE = 'INC-20261028-0016';

/**
 * A prefix (INC or REQ), the day it was opened as eight digits, then the
 * number of the day, which the backend pads to at least four digits.
 */
export const TICKET_PATTERN = /^(?:INC|REQ)-\d{8}-\d{4,}$/;

/** Unsuccessful searches allowed before searching pauses. */
export const MAX_TRACK_ATTEMPTS = 5;

/** How long the pause lasts after the last allowed attempt. */
export const TRACK_LOCK_MINUTES = 15;

export const TICKET_FORMAT_MESSAGE = `Ticket numbers look like ${TICKET_EXAMPLE}. Please check and try again.`;

/** What the ticket box says before anything is typed. */
export const TICKET_PLACEHOLDER = `Ticket number, e.g. ${TICKET_EXAMPLE}`;

/** What a ticket number that matches no report gets. */
export const TICKET_MISMATCH_MESSAGE =
  'We couldn’t find a report with that ticket number. Check it and try again.';

export const TRACK_LOCKED_MESSAGE =
  'Too many unsuccessful attempts. Searching is paused for 15 minutes to keep reports private.';

/** Shown when the search never reached the backend; it is not a failed attempt. */
export const TRACK_FAILED_MESSAGE =
  'Could not reach the server. Check your connection and try again.';

/**
 * Ticket numbers are matched without spaces or lower case, and however they
 * were copied or typed: `inc 20261028 0016`, `INC20261028-0016` and
 * `inc_20261028_0016` all become `INC-20261028-0016`. Anything that does not
 * fit the shape is only tidied, so the format message can still explain it.
 */
export function normaliseTicket(value: string): string {
  const tidy = value.trim().toUpperCase();
  const parts = tidy.match(/^(INC|REQ)[\s._-]*(\d{8})[\s._-]*(\d{4,})$/);
  return parts ? `${parts[1]}-${parts[2]}-${parts[3]}` : tidy;
}

/** What is said under a failed search while only a few tries are left. */
export function attemptsLeftNote(left: number): string {
  if (left <= 0 || left > 3) return '';
  return left === 1
    ? 'You have 1 try left before searching pauses for 15 minutes.'
    : `You have ${left} tries left before searching pauses for 15 minutes.`;
}

/** True when what was typed could be a ticket the backend knows. */
export function looksLikeTicket(value: string): boolean {
  return TICKET_PATTERN.test(normaliseTicket(value));
}

/** The five steps every report passes through, in order. */
export const TRACK_STAGES = [
  'Reported',
  'In progress',
  'On hold',
  'Resolved',
  'Closed',
] as const;

export type TrackStatus = (typeof TRACK_STAGES)[number];

/** Index into {@link TRACK_STAGES}: how far along the report is. */
export type TrackStage = 0 | 1 | 2 | 3 | 4;

/**
 * The backend's own wording, folded onto the five steps. "Awaiting Info" and
 * "Pending Parts" leave the work waiting on somebody, so they show as on hold.
 */
const STATUS_ALIASES: Record<string, TrackStatus> = {
  new: 'Reported',
  reported: 'Reported',
  received: 'Reported',
  submitted: 'Reported',
  open: 'Reported',
  reopened: 'Reported',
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
  closed: 'Closed',
  completed: 'Resolved',
  done: 'Resolved',
};

/** Every status the backend can send lands on one of the five steps. */
export function canonicalStatus(raw: string): TrackStatus {
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return STATUS_ALIASES[key] ?? 'Reported';
}

/** Where a ticket sits in the tracker. */
export function stageOf(status: TrackStatus): TrackStage {
  return TRACK_STAGES.indexOf(status) as TrackStage;
}
