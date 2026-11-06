import type {
  PublicReportReceipt,
  PublicTrackQuery,
} from '../../api/publicReport';
import {
  hasTwoNames,
  isValidEmail,
  normalisePhone,
  type ContactDraft,
} from './contact';

/**
 * Looking a report up without an account: how someone proves the report is
 * theirs, which four steps the tracker shows, and the limits that keep one
 * person from guessing somebody else's details.
 */

/** How someone proved the report is theirs. */
export type TrackIdentity =
  | { mode: 'named'; name: string; proof: string }
  | { mode: 'anon'; code: string };

export type IdentityMode = TrackIdentity['mode'];

/** What the "Confirm it's you" pop-up holds while it is being filled in. */
export interface IdentityDraft {
  mode: IdentityMode;
  name: string;
  proof: string;
  code: string;
}

export const EMPTY_IDENTITY_DRAFT: IdentityDraft = {
  mode: 'named',
  name: '',
  proof: '',
  code: '',
};

/** The controls that can be wrong, named so the modal can focus the first. */
export type IdentityField = 'name' | 'proof' | 'code';

export type IdentityErrors = Partial<Record<IdentityField, string>>;

/** The shape of the ticket numbers the backend mints. */
export const TICKET_EXAMPLE = 'INC-20261028-0016';

/**
 * A prefix (INC or REQ), the day it was opened as eight digits, then the
 * number of the day, which the backend pads to at least four digits.
 */
export const TICKET_PATTERN = /^(?:INC|REQ)-\d{8}-\d{4,}$/;

/** What a tracking code looks like when it is written down. */
export const TRACKING_CODE_EXAMPLE = 'ABCD-2345';

/**
 * Eight letters or digits: the code itself. The backend compares codes with
 * the punctuation taken out, so the hyphen is the person's choice, not ours,
 * and this is checked against {@link compactTrackingCode}.
 */
export const TRACKING_CODE_PATTERN = /^[A-Z0-9]{8}$/;

/** What the tracking-code box asks for. */
export const TRACKING_CODE_MESSAGE = `Enter your tracking code, e.g. ${TRACKING_CODE_EXAMPLE}.`;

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
 * A tracking code as the backend compares it: letters and digits only, upper
 * case. `k7m2 9qxa`, `K7M2-9QXA` and `k7m29qxa` all come out the same.
 */
export function compactTrackingCode(value: string): string {
  return value.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/** A tracking code written the way the backend mints it: `K7M2-9QXA`. */
export function normaliseTrackingCode(value: string): string {
  const compact = compactTrackingCode(value);
  return compact.length === 8
    ? `${compact.slice(0, 4)}-${compact.slice(4)}`
    : compact;
}

/**
 * Checks the answers on "Confirm it's you". Only the fields the chosen way of
 * reporting actually asks for are looked at.
 */
export function validateIdentity(draft: IdentityDraft): IdentityErrors {
  const found: IdentityErrors = {};
  if (draft.mode === 'anon') {
    if (!TRACKING_CODE_PATTERN.test(compactTrackingCode(draft.code))) {
      found.code = TRACKING_CODE_MESSAGE;
    }
    return found;
  }

  if (!hasTwoNames(draft.name)) {
    found.name = 'Enter the name you used when reporting.';
  }
  if (!normalisePhone(draft.proof) && !isValidEmail(draft.proof)) {
    found.proof = 'Enter the phone number or email you gave when reporting.';
  }
  return found;
}

/** The identity behind a set of answers that already passed validation. */
export function identityFromDraft(draft: IdentityDraft): TrackIdentity {
  if (draft.mode === 'anon') {
    return { mode: 'anon', code: normaliseTrackingCode(draft.code) };
  }
  return {
    mode: 'named',
    name: draft.name.trim().replace(/\s+/g, ' '),
    proof: normalisePhone(draft.proof) ?? draft.proof.trim(),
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
      ? { mode: 'anon', code: normaliseTrackingCode(receipt.trackingCode) }
      : null;
  }

  const name = contact.name.trim().replace(/\s+/g, ' ');
  const proof = normalisePhone(contact.phone) ?? contact.email.trim();
  if (!name || !proof) return null;
  return { mode: 'named', name, proof };
}

/**
 * The ticket number with the proof of identity, as every protected request
 * carries them, so the tracker can never ask for the same report in a
 * different way from the rest of the page.
 */
export function trackQuery(
  identity: TrackIdentity,
  ticketNumber: string
): PublicTrackQuery {
  if (identity.mode === 'anon') {
    return { ticketNumber, trackingCode: identity.code };
  }
  const query: PublicTrackQuery = { ticketNumber, name: identity.name };
  const phone = normalisePhone(identity.proof);
  if (phone) query.phone = phone;
  else query.email = identity.proof;
  return query;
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
