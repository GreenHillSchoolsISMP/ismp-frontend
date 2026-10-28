import type {
  PublicReportReceipt,
  PublicTrackQuery,
} from '../../api/publicReport';
import { hasTwoNames, normalisePhone, type ContactDraft } from './contact';

/**
 * Looking a report up without an account: how someone proves the report is
 * theirs, which four steps the tracker shows, and the limits that keep one
 * person from guessing somebody else's details.
 */

/** How someone proved the report is theirs. */
export type TrackIdentity =
  | { mode: 'named'; name: string; phone: string }
  | { mode: 'anon'; code: string };

export type IdentityMode = TrackIdentity['mode'];

/** What the "Confirm it's you" pop-up holds while it is being filled in. */
export interface IdentityDraft {
  mode: IdentityMode;
  name: string;
  phone: string;
  code: string;
}

export const EMPTY_IDENTITY_DRAFT: IdentityDraft = {
  mode: 'named',
  name: '',
  phone: '',
  code: '',
};

/** The controls that can be wrong, named so the modal can focus the first. */
export type IdentityField = 'name' | 'phone' | 'code';

export type IdentityErrors = Partial<Record<IdentityField, string>>;

/** The shape of the ticket numbers the backend mints. */
export const TICKET_EXAMPLE = 'INC-20261028-0016';

/**
 * A prefix (INC or REQ), the day it was opened as eight digits, then the
 * number of the day, which the backend pads to at least four digits.
 */
export const TICKET_PATTERN = /^(?:INC|REQ)-\d{8}-\d{4,}$/;

/** Six letters or digits, the shape of a tracking code. */
export const TRACKING_CODE_PATTERN = /^[A-Za-z0-9]{6}$/;

/** Unsuccessful searches allowed before searching pauses. */
export const MAX_TRACK_ATTEMPTS = 5;

/** How long the pause lasts after the last allowed attempt. */
export const TRACK_LOCK_MINUTES = 15;

export const TICKET_FORMAT_MESSAGE = `Ticket numbers look like ${TICKET_EXAMPLE}. Please check and try again.`;

/** What the ticket box says before anything is typed. */
export const TICKET_PLACEHOLDER = `Ticket number, e.g. ${TICKET_EXAMPLE}`;

/** The one message a wrong ticket or wrong details both get, on purpose. */
export const TICKET_MISMATCH_MESSAGE =
  'We couldn’t find a report matching those details. Check your ticket number and details and try again.';

export const TRACK_LOCKED_MESSAGE =
  'Too many unsuccessful attempts. Searching is paused for 15 minutes to keep reports private.';

/** Shown when the search never reached the backend; it is not a failed attempt. */
export const TRACK_FAILED_MESSAGE =
  'Could not reach the server. Check your connection and try again.';

/** Ticket numbers are matched without spaces or lower case. */
export function normaliseTicket(value: string): string {
  return value.trim().toUpperCase();
}

/** True when what was typed could be a ticket the backend knows. */
export function looksLikeTicket(value: string): boolean {
  return TICKET_PATTERN.test(normaliseTicket(value));
}

/**
 * Checks the answers on "Confirm it's you". Only the fields the chosen way of
 * reporting actually asks for are looked at.
 */
export function validateIdentity(draft: IdentityDraft): IdentityErrors {
  const found: IdentityErrors = {};
  if (draft.mode === 'anon') {
    if (!TRACKING_CODE_PATTERN.test(draft.code.trim())) {
      found.code = 'Enter the 6-character tracking code.';
    }
    return found;
  }

  if (!hasTwoNames(draft.name)) {
    found.name = 'Enter the name you used when reporting.';
  }
  if (!normalisePhone(draft.phone)) {
    found.phone = 'Enter the phone number you gave, e.g. 0772 123 456.';
  }
  return found;
}

/** The identity behind a set of answers that already passed validation. */
export function identityFromDraft(draft: IdentityDraft): TrackIdentity {
  if (draft.mode === 'anon') {
    return { mode: 'anon', code: draft.code.trim().toUpperCase() };
  }
  return {
    mode: 'named',
    name: draft.name.trim().replace(/\s+/g, ' '),
    phone: normalisePhone(draft.phone) ?? draft.phone.trim(),
  };
}

/**
 * The identity of a report that was just sent, so "Track this report" can go
 * straight to the search: sending it already proved who they are. An anonymous
 * report has nothing but its tracking code, the day the backend mints one.
 * Returns null when the details needed to search again are missing.
 */
export function identityFromReceipt(
  receipt: PublicReportReceipt,
  contact: ContactDraft
): TrackIdentity | null {
  if (receipt.anonymous) {
    return receipt.trackingCode
      ? { mode: 'anon', code: receipt.trackingCode.toUpperCase() }
      : null;
  }

  const name = contact.name.trim().replace(/\s+/g, ' ');
  const phone = normalisePhone(contact.phone);
  if (!name || !phone) return null;
  return { mode: 'named', name, phone };
}

/**
 * The ticket number with the proof of identity, as every protected request
 * carries them. Shared by the tracker and the notification settings screen so
 * the two can never ask for the same report in different words.
 */
export function trackQuery(
  identity: TrackIdentity,
  ticketNumber: string
): PublicTrackQuery {
  return identity.mode === 'anon'
    ? { ticketNumber, trackingCode: identity.code }
    : { ticketNumber, name: identity.name, phone: identity.phone };
}

/** The four steps every report passes through, in order. */
export const TRACK_STAGES = [
  'Reported',
  'In progress',
  'On hold',
  'Resolved',
] as const;

export type TrackStatus = (typeof TRACK_STAGES)[number];

/** Index into {@link TRACK_STAGES}: how far along the report is. */
export type TrackStage = 0 | 1 | 2 | 3;

/**
 * The backend's own wording, folded onto the four steps. "Awaiting Info" and
 * "Pending Parts" leave the work waiting on somebody, so they show as on hold.
 */
const STATUS_ALIASES: Record<string, TrackStatus> = {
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
export function canonicalStatus(raw: string): TrackStatus {
  const key = raw.trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  return STATUS_ALIASES[key] ?? 'Reported';
}

/** Where a ticket sits in the tracker. */
export function stageOf(status: TrackStatus): TrackStage {
  return TRACK_STAGES.indexOf(status) as TrackStage;
}
