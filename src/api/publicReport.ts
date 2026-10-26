import { apiClient, toApiError } from "./client";
import { submitIncident, trackTicket } from "./ismp";
import type { IncidentDto, IncidentSubmission, TrackTicketDto } from "./types";
import { formatReportWhen } from "../pages/PublicReport/datetime";

/**
 * The public reporting page reports through the same incidents endpoint the
 * staff app uses, but from outside the signed-in shell: no token, an extra
 * free-text place, the time the person says it happened, and (for the teams
 * that allow it) a report with no contact details at all.
 */

/** Everything the report carries, already validated by the form. */
export interface PublicReportFields {
  /** Numeric department id; the public page holds it as a string. */
  department: number;
  /** The parent category, only when the chosen subcategory row carries one. */
  category?: number;
  subcategory: number;
  /** The chosen subcategory's name; the title is built from it alone. */
  subcategoryName: string;
  campus: number;
  /** "Where exactly?", exactly as typed, GPS reading included. */
  location: string;
  /** What the person said happened. */
  description: string;
  /** ISO timestamp of when it happened. */
  occurredAt: string;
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
   * The backend does not mint these yet. Once it does, an anonymous report can
   * be followed up with the code instead of a name and phone number.
   */
  trackingCode: string | null;
  /** The team that owns the report, as the backend names it. */
  departmentName: string | null;
  /** Anonymous reports can only be followed up with the ticket number. */
  anonymous: boolean;
}

/**
 * The incident as the public page reads it. The backend is expected to start
 * returning a tracking code, so it is read here rather than widening the
 * shared incident type for a field no other screen shows.
 */
type IncidentWithTrackingCode = IncidentDto & { tracking_code?: string | null };

function readText(source: Record<string, unknown>, ...names: string[]) {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

/**
 * The report as the team reads it: when it happened, what happened, and how it
 * arrived. An anonymous report says so instead of naming who sent it.
 */
function publicDescription(fields: PublicReportFields): string {
  const happened = `When it happened: ${formatReportWhen(fields.occurredAt)}`;
  const footer = fields.anonymous
    ? ["---", "Reported anonymously through the public page."]
    : [
        "---",
        "Reported through the public page.",
        `Reporter type: ${fields.role?.trim() || "Not given"}`,
        "Consent to be contacted: Yes",
      ];
  return `${happened}\n\n${fields.description.trim()}\n\n${footer.join("\n")}`;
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
    title: `Public report: ${fields.subcategoryName}`,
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

function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Asks the backend what happened to one ticket. Null means nothing matched,
 * which is the same answer for a wrong ticket and for one that is not this
 * person's. Anything else that went wrong is thrown, so the caller can tell a
 * failed request from a search that found nothing.
 */
export async function trackPublicReport(
  ticketNumber: string
): Promise<PublicReportTicket | null> {
  let tracked: TrackTicketDto;
  try {
    tracked = await trackTicket(ticketNumber);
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

/**
 * The ticket number with the proof of identity, which is how every protected
 * public request travels: the server alone decides whether they match. The
 * notification screens are the only callers left until the tracker can check
 * identity itself.
 */
function identityBody(query: PublicTrackQuery): Record<string, string> {
  const body: Record<string, string> = { ticket_number: query.ticketNumber };
  if (query.trackingCode) body.tracking_code = query.trackingCode;
  if (query.name) body.name = query.name;
  if (query.phone) body.phone = query.phone;
  return body;
}

/**
 * The switches on the notification settings screen: how updates go out, and
 * which moments are worth a message.
 */
export interface NotificationPrefs {
  sms: boolean;
  whatsapp: boolean;
  email: boolean;
  /** The status moved on, e.g. work started or it went on hold. */
  status: boolean;
  /** The team needs more information from the person who reported. */
  info: boolean;
  /** The report was closed, with a short summary of what was done. */
  resolved: boolean;
}

/** Every switch on that screen, in the order it is shown. */
export const NOTIFICATION_PREF_KEYS = [
  "sms",
  "whatsapp",
  "email",
  "status",
  "info",
  "resolved",
] as const;

export type NotificationPrefKey = (typeof NOTIFICATION_PREF_KEYS)[number];

/**
 * What the screen starts from. The number arrives already masked by the
 * server, and the address itself is never needed here, only whether one was
 * given with the report.
 */
export interface PublicNotificationSettings {
  /** The masked number updates go to, e.g. "+256 772 ••• 456". */
  phone: string | null;
  /** True when an email address was given with the report. */
  hasEmail: boolean;
  prefs: NotificationPrefs;
}

export type NotificationSettingsOutcome =
  | { status: "found"; settings: PublicNotificationSettings }
  | { status: "not-found" }
  | { status: "unavailable" };

export type NotificationSaveOutcome =
  | { status: "saved"; prefs: NotificationPrefs }
  | { status: "not-found" }
  | { status: "unavailable" };

/**
 * TODO(backend): these two endpoints do not exist yet.
 * `docs/public-report-backend.md` lists what they must accept and return. Until
 * they do, development and tests work from made-up settings and a production
 * build says the feature isn't available yet.
 */
const NOTIFICATION_SETTINGS_PATH = "/incidents/notification-settings/";
const NOTIFICATION_SAVE_PATH = "/incidents/notification-settings/save/";

/** Answers that mean the endpoint has not been built yet. */
const MISSING_ENDPOINT_STATUSES = [404, 405, 501];

/** Development-only settings, so the screen can be built before the backend. */
const DEV_SETTINGS: PublicNotificationSettings = {
  phone: "+256 772 ••• 456",
  hasEmail: true,
  prefs: {
    sms: true,
    whatsapp: false,
    email: true,
    status: true,
    info: true,
    resolved: true,
  },
};

function readPrefs(
  source: Record<string, unknown>,
  hasEmail: boolean
): NotificationPrefs {
  const flag = (key: NotificationPrefKey, fallback: boolean) => {
    const value = source[key];
    return typeof value === "boolean" ? value : fallback;
  };

  return {
    sms: flag("sms", true),
    whatsapp: flag("whatsapp", false),
    // Nothing to send to when no address was given, so it stays off.
    email: hasEmail && flag("email", true),
    status: flag("status", true),
    info: flag("info", true),
    resolved: flag("resolved", true),
  };
}

function readSettings(payload: unknown): PublicNotificationSettings | null {
  const source = readRecord(payload);
  if (!source) return null;
  if (source.found === false || source.exists === false) return null;

  // Some replies wrap the settings in their own object; the switches may then
  // sit at that level or one step further down under `prefs`.
  const record = readRecord(source.settings) ?? source;
  const nested = readRecord(record.prefs) ?? readRecord(record.preferences);

  const phone = readText(
    record,
    "phone",
    "phone_number",
    "reporter_phone",
    "masked_phone"
  );
  const email = readText(record, "email", "email_address", "reporter_email");

  let hasEmail = Boolean(email);
  if (typeof record.has_email === "boolean") hasEmail = record.has_email;
  else if (typeof record.hasEmail === "boolean") hasEmail = record.hasEmail;

  const mentionsSettings =
    nested !== null ||
    phone !== null ||
    typeof record.has_email === "boolean" ||
    typeof record.hasEmail === "boolean" ||
    NOTIFICATION_PREF_KEYS.some((key) => typeof record[key] === "boolean");

  // A reply that says nothing about settings is not a settings reply.
  if (!mentionsSettings) return null;

  return { phone, hasEmail, prefs: readPrefs(nested ?? record, hasEmail) };
}

/** Folds a failed settings request onto the two answers the screen knows. */
function notificationFailure(error: unknown): "not-found" | "unavailable" {
  const failure = toApiError(error);
  if (
    failure.status !== null &&
    MISSING_ENDPOINT_STATUSES.includes(failure.status)
  ) {
    return "unavailable";
  }
  if (failure.status !== null && NO_MATCH_STATUSES.includes(failure.status)) {
    return "not-found";
  }
  throw failure;
}

/**
 * Reads the notification settings of one report. The ticket number and the
 * proof of identity travel together, so the server alone decides whether they
 * may be read.
 */
export async function getPublicNotificationSettings(
  query: PublicTrackQuery
): Promise<NotificationSettingsOutcome> {
  if (import.meta.env.DEV) {
    return { status: "found", settings: DEV_SETTINGS };
  }

  let payload: unknown;
  try {
    const { data } = await apiClient.post<unknown>(
      NOTIFICATION_SETTINGS_PATH,
      identityBody(query)
    );
    payload = data;
  } catch (error) {
    return { status: notificationFailure(error) };
  }

  const settings = readSettings(payload);
  return settings ? { status: "found", settings } : { status: "not-found" };
}

/**
 * Stores the switches for one report. The whole set goes up at once, so the
 * server never has to guess what was left out.
 */
export async function savePublicNotificationSettings(
  query: PublicTrackQuery,
  prefs: NotificationPrefs
): Promise<NotificationSaveOutcome> {
  if (import.meta.env.DEV) {
    return { status: "saved", prefs };
  }

  let payload: unknown;
  try {
    const { data } = await apiClient.post<unknown>(NOTIFICATION_SAVE_PATH, {
      ...identityBody(query),
      prefs,
    });
    payload = data;
  } catch (error) {
    return { status: notificationFailure(error) };
  }

  // A server that echoes the stored settings has the last word.
  const settings = readSettings(payload);
  return { status: "saved", prefs: settings?.prefs ?? prefs };
}

/** The sentence to show when {@link submitPublicReport} fails. */
export function failureMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Your report could not be sent. Check your connection and try again.";
}
