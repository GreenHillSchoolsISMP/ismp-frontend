import { toApiError } from "./client";
import { submitPublicIncident, trackTicket, verifyAndTrackTicket } from "./ismp";
import type { IncidentDto, IncidentSubmission, TrackTicketDto } from "./types";

/**
 * The public reporting page reports through the backend's public route, which
 * applies the public rules (consent, spam trap, rate limit, tracking code) to
 * the same incident the staff app then reads.
 */

/** Everything the report carries, already validated by the form. */
export interface PublicReportFields {
  /** Numeric department id; the public page holds it as a string. */
  department: number;
  /** The parent category, only when the chosen subcategory row carries one. */
  category?: number;
  subcategory: number;
  campus: number;
  /** The incident title, exactly as typed. */
  title: string;
  /** The place, as typed, GPS reading included. */
  location: string;
  /** What the person said happened. */
  description: string;
  /** Contact details, empty for an anonymous report. */
  name?: string;
  phone?: string;
  email?: string;
  /** What the person does, as the backend's `reporter_role`. */
  role?: string;
  /** True when they agreed to be contacted about this report. */
  consent?: boolean;
  anonymous: boolean;
  /** A GPS reading, only ever sent when both numbers are known. */
  latitude?: number;
  longitude?: number;
  attachments?: File[];
}

/** What the person is shown once the report has been accepted. */
export interface PublicReportReceipt {
  ticketNumber: string;
  /**
   * Set once the backend mints one. Until then the ticket number is the only
   * way back to the report.
   */
  trackingCode: string | null;
  /** The team that owns the report, as the backend names it. */
  departmentName: string | null;
  /** Anonymous reports can only be followed up with the ticket number. */
  anonymous: boolean;
  /** True only when the backend says it emailed the confirmation. */
  emailSent?: boolean;
}

/**
 * The incident as the public page reads it. The backend is expected to start
 * returning a tracking code, so it is read here rather than widening the
 * shared incident type for a field no other screen shows.
 */
type IncidentWithTrackingCode = IncidentDto & {
  tracking_code?: string | null;
  email_sent?: boolean;
};

/**
 * The report as the team reads it: exactly what the person typed. Who they are
 * and whether they agreed to be contacted travel as their own fields, so
 * nothing about them is repeated inside the description.
 */
function publicDescription(fields: PublicReportFields): string {
  return fields.description.trim();
}

/**
 * The tracking code the backend mints for a report it cannot match by email or
 * phone. Any non-empty text it sends under `tracking_code` is the code to keep;
 * empty means none was minted.
 */
function readTrackingCode(created: IncidentWithTrackingCode): string | null {
  const code = created.tracking_code;
  return typeof code === "string" && code.trim() ? code.trim() : null;
}

/** A coordinate to five decimals, the precision the page already shows. */
function roundCoordinate(value: number): number {
  return Number(value.toFixed(5));
}

/**
 * Sends the report through the public route, with the reporter fields the
 * backend stores, and returns the ticket number it minted. Rejects with the
 * normalised API error so the caller can say what went wrong.
 */
export async function submitPublicReport(
  fields: PublicReportFields
): Promise<PublicReportReceipt> {
  const submission: IncidentSubmission = {
    department: fields.department,
    subcategory: fields.subcategory,
    campus: fields.campus,
    title: fields.title,
    location: fields.location,
    description: publicDescription(fields),
    is_anonymous: fields.anonymous,
    // A person never sees this field; anything in it came from a bot.
    website: "",
  };
  if (fields.category !== undefined) submission.category = fields.category;

  // An anonymous report carries no contact details at all, not even empty ones.
  if (!fields.anonymous) {
    if (fields.name) submission.reporter_name = fields.name;
    if (fields.phone) submission.reporter_phone = fields.phone;
    if (fields.email) submission.reporter_email = fields.email;
    if (fields.role) submission.reporter_role = fields.role;
    submission.consent_given = fields.consent === true;
  }

  // A map pin needs both numbers, so a lone reading stays behind.
  if (fields.latitude !== undefined && fields.longitude !== undefined) {
    // The browser reports a dozen decimals; the backend's coordinate fields
    // allow nine digits in all, so five decimals (about a metre) is sent.
    submission.latitude = roundCoordinate(fields.latitude);
    submission.longitude = roundCoordinate(fields.longitude);
  }
  if (fields.attachments?.length) submission.attachments = fields.attachments;

  let created: IncidentWithTrackingCode;
  try {
    created = await submitPublicIncident(submission);
  } catch (error) {
    throw toApiError(error);
  }

  return {
    ticketNumber: created.ticket_number,
    trackingCode: readTrackingCode(created),
    departmentName: created.department_name || null,
    anonymous: fields.anonymous,
    emailSent: created.email_sent === true,
  };
}

/**
 * One report as the public tracker shows it. Priority, SLA, stage dates and
 * whoever is handling it stay inside the school: the page never asks for them
 * and so has no way to show them.
 */
export interface PublicReportTicket {
  ticketNumber: string;
  title: string;
  /** The backend's own wording; the tracker maps it onto its four steps. */
  status: string;
  /** The latest line meant for the person who reported. */
  progressMessage: string;
  /** The team that owns the report, as the backend names it. */
  department: string | null;
  category: string;
  campus: string;
  lastUpdated: string;
}

/**
 * The ticket number and the proof of identity travel together in one request,
 * so the browser never downloads a report it then has to check by itself. A
 * wrong ticket and a wrong name get the same answer.
 */
export interface PublicTrackQuery {
  ticketNumber: string;
  /** Name and contact detail given when reporting; named reports only. */
  name?: string;
  phone?: string;
  email?: string;
  /** The code handed out instead of contact details. */
  trackingCode?: string;
}

/** Answers that mean "not this ticket, or not your details". */
const NO_MATCH_STATUSES = [400, 401, 403, 404];

/**
 * Asks the backend what happened to one ticket. Null means nothing matched,
 * which is the same answer for a wrong ticket and for one that is not this
 * person's. Anything else that went wrong is thrown, so the caller can tell a
 * failed request from a search that found nothing.
 *
 * The details are only in the query when the backend can check them, so an
 * unconnected page sends the ticket number and nothing else.
 */
export async function trackPublicReport(
  query: PublicTrackQuery
): Promise<PublicReportTicket | null> {
  // With a proof (the tracking code, or the phone number given when
  // reporting) the backend checks it and returns the ticket in one request.
  // Without one the plain lookup is used, which the backend may refuse.
  const proof = query.trackingCode || query.phone || query.email || "";
  let tracked: TrackTicketDto;
  try {
    tracked = proof
      ? await verifyAndTrackTicket(query.ticketNumber, proof)
      : await trackTicket(query.ticketNumber);
  } catch (error) {
    const failure = toApiError(error);
    if (failure.status !== null && NO_MATCH_STATUSES.includes(failure.status)) {
      return null;
    }
    throw failure;
  }

  return {
    ticketNumber: tracked.ticket_number,
    title: tracked.title,
    status: tracked.status,
    progressMessage: tracked.progress_message,
    department: tracked.department_name,
    category: tracked.category_name,
    campus: tracked.campus_name,
    lastUpdated: tracked.last_updated,
  };
}

/** The sentence to show when {@link submitPublicReport} fails. */
export function failureMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Your report could not be sent. Check your connection and try again.";
}

/** Where the person has to go to put a rejected report right. */
export type PublicSubmitTarget = "consent" | "review";

export interface PublicSubmitFailure {
  /** What the backend said, ready to show. */
  message: string;
  /**
   * "consent" means the report was turned down for the consent box, which only
   * the contact pop-up can tick, so that pop-up comes back with the reason.
   * Everything else is read in the review, which stays open.
   */
  target: PublicSubmitTarget;
}

/**
 * Reads the backend's refusal: the sentence to show, and the pop-up that can
 * put it right. Nothing is lost either way, so the same report can be sent
 * again once it is fixed.
 */
export function submitFailure(error: unknown): PublicSubmitFailure {
  const message = failureMessage(error);
  const fields = (error as { fields?: unknown } | null | undefined)?.fields;
  const refusedForConsent =
    !!fields &&
    typeof fields === "object" &&
    Object.prototype.hasOwnProperty.call(fields, "consent_given");
  return { message, target: refusedForConsent ? "consent" : "review" };
}