import { toApiError } from "./client";
import { confirmTicketIdentity, submitIncident, trackTicket } from "./ismp";
import type { IncidentDto, IncidentSubmission, TrackTicketDto } from "./types";

/**
 * The public reporting page reports through the same incidents endpoint the
 * staff app uses, but from outside the signed-in shell: a title and place the
 * reporter types themselves, and (for the teams that allow it) a report with
 * no contact details at all.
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
  role?: string;
  anonymous: boolean;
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
 * The report as the team reads it: what happened, and how it arrived. An
 * anonymous report says so instead of naming who sent it.
 */
function publicDescription(fields: PublicReportFields): string {
  const footer = fields.anonymous
    ? ["---", "Reported anonymously through the public page."]
    : [
        "---",
        "Reported through the public page.",
        `Reporter type: ${fields.role?.trim() || "Not given"}`,
        "Consent to be contacted: Yes",
      ];
  return `${fields.description.trim()}\n\n${footer.join("\n")}`;
}

/**
 * The tracking code, once the backend grows one: any non-empty text it sends
 * under `tracking_code` is the code to keep. Empty means none was minted.
 */
function readTrackingCode(created: IncidentWithTrackingCode): string | null {
  const code = created.tracking_code;
  return typeof code === "string" && code.trim() ? code.trim() : null;
}

/**
 * Sends the report through the incidents endpoint the staff app already uses,
 * and returns the ticket number it minted. Rejects with the normalised API
 * error so the caller can say what went wrong.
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
  };
  if (fields.category !== undefined) submission.category = fields.category;

  // An anonymous report carries no contact details at all, not even empty ones.
  if (!fields.anonymous) {
    if (fields.name) submission.reporter_name = fields.name;
    if (fields.phone) submission.reporter_phone = fields.phone;
    if (fields.email) submission.reporter_email = fields.email;
  }
  if (fields.attachments?.length) submission.attachments = fields.attachments;

  let created: IncidentWithTrackingCode;
  try {
    created = await submitIncident(submission);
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
  /** Name and phone given when reporting; named reports only. */
  name?: string;
  phone?: string;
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
  // When the page can check identity it sends the proof first (the tracking
  // code, or name + phone); the backend answers the same way for a wrong
  // ticket and for someone else's, and only then is the report fetched.
  const proof: { tracking_code?: string; name?: string; phone?: string } = {};
  if (query.trackingCode) proof.tracking_code = query.trackingCode;
  if (query.name) proof.name = query.name;
  if (query.phone) proof.phone = query.phone;
  let tracked: TrackTicketDto;
  try {
    if (Object.keys(proof).length > 0) {
      await confirmTicketIdentity(query.ticketNumber, proof);
    }
    tracked = await trackTicket(query.ticketNumber);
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