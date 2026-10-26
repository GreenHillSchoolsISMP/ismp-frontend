import { apiClient, toApiError } from "./client";
import { submitIncident } from "./ismp";
import type { IncidentDto, IncidentSubmission } from "./types";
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

/** One public update on a report. Internal notes never reach this list. */
export interface PublicReportUpdate {
  at: string;
  message: string;
}

/** What the tracker shows once the backend has confirmed who is asking. */
export interface PublicReportTicket {
  ticketNumber: string;
  title: string;
  /** The backend's own wording; the tracker maps it onto its four steps. */
  status: string;
  /** When each of the four steps was reached, in order, or null. */
  times: (string | null)[];
  category: string;
  campus: string;
  /** First name and role only, never a staff account. */
  officer: string | null;
  /** Public updates, newest first. */
  updates: PublicReportUpdate[];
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

export type PublicTrackOutcome =
  | { found: true; ticket: PublicReportTicket }
  | { found: false };

/**
 * TODO(backend): the public tracker endpoint below is the shape this page
 * expects; `docs/public-report-backend.md` lists the fields, and the backend
 * must count failed attempts itself rather than trusting the browser.
 */
const TRACK_PATH = "/incidents/track/";

/** Answers that mean "not this ticket, or not your details". */
const NO_MATCH_STATUSES = [400, 401, 403, 404];

function readRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** "Ivan, ICT Technician": a first name and a role, nothing more. */
function readOfficer(value: unknown): string | null {
  if (typeof value === "string") return value.trim() || null;

  const record = readRecord(value);
  if (!record) return null;

  const name = readText(record, "first_name", "firstName", "name", "full_name");
  if (!name) return null;
  const role = readText(record, "role", "title", "position", "job_title");
  return role ? `${name}, ${role}` : name;
}

/** The four step dates, from whichever shape the server sends them in. */
function readTimes(source: Record<string, unknown>): (string | null)[] {
  const list = source.times ?? source.status_times ?? source.timeline;

  if (Array.isArray(list)) {
    return [0, 1, 2, 3].map((index) => {
      const entry = list[index];
      if (typeof entry === "string") return entry;
      const record = readRecord(entry);
      return record
        ? readText(record, "at", "date", "time", "reached_at")
        : null;
    });
  }

  const record = readRecord(list);
  if (!record) return [null, null, null, null];
  return ["reported", "in_progress", "on_hold", "resolved"].map((key) =>
    readText(record, key)
  );
}

function readUpdates(source: Record<string, unknown>): PublicReportUpdate[] {
  const list = source.updates ?? source.public_updates;
  if (!Array.isArray(list)) return [];

  const updates: PublicReportUpdate[] = [];
  for (const entry of list) {
    if (Array.isArray(entry)) {
      const [at, message] = entry;
      if (typeof at === "string" && typeof message === "string") {
        updates.push({ at, message });
      }
      continue;
    }

    const record = readRecord(entry);
    if (!record) continue;
    const message = readText(record, "message", "body", "text", "summary");
    const at = readText(record, "at", "created_at", "createdAt", "date");
    if (message && at) updates.push({ at, message });
  }

  // Newest first, whichever order the server used.
  return updates.sort(
    (left, right) => (Date.parse(right.at) || 0) - (Date.parse(left.at) || 0)
  );
}

function readTicket(payload: unknown): PublicReportTicket | null {
  const source = readRecord(payload);
  if (!source) return null;
  if (source.found === false || source.exists === false) return null;

  const wrapped =
    readRecord(source.ticket) ??
    readRecord(source.report) ??
    readRecord(source.result);
  const record = wrapped ?? source;

  const ticketNumber = readText(
    record,
    "ticket_number",
    "ticketNumber",
    "reference",
    "number"
  );
  if (!ticketNumber) return null;

  return {
    ticketNumber,
    title: readText(record, "title", "subject") ?? "Report",
    status: readText(record, "status", "state") ?? "Reported",
    times: readTimes(record),
    category:
      readText(record, "category", "category_name", "department_name") ?? "",
    campus: readText(record, "campus_name", "campus") ?? "",
    officer: readOfficer(record.officer ?? record.assigned_to ?? record.handler),
    updates: readUpdates(record),
  };
}

/**
 * The ticket number with the proof of identity, which is how every protected
 * public request travels: the server alone decides whether they match.
 */
function identityBody(query: PublicTrackQuery): Record<string, string> {
  const body: Record<string, string> = { ticket_number: query.ticketNumber };
  if (query.trackingCode) body.tracking_code = query.trackingCode;
  if (query.name) body.name = query.name;
  if (query.phone) body.phone = query.phone;
  return body;
}

/**
 * Asks the backend what happened to one report. The ticket number goes out
 * with the name and phone, or with the tracking code, in a single request;
 * the answer is either the ticket or nothing at all.
 */
export async function lookupPublicReport(
  query: PublicTrackQuery
): Promise<PublicTrackOutcome> {
  let payload: unknown;
  try {
    const { data } = await apiClient.post<unknown>(
      TRACK_PATH,
      identityBody(query)
    );
    payload = data;
  } catch (error) {
    const failure = toApiError(error);
    if (failure.status !== null && NO_MATCH_STATUSES.includes(failure.status)) {
      return { found: false };
    }
    throw failure;
  }

  const ticket = readTicket(payload);
  return ticket ? { found: true, ticket } : { found: false };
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
