import { apiClient, toApiError } from "./client";

/**
 * The public reporting page posts to the same incidents endpoint the staff app
 * uses, but from outside the signed-in shell: no token, an extra free-text
 * place, the time the person says it happened, and (for the teams that allow
 * it) a report with no contact details at all.
 */

/** Everything the report carries, already validated by the form. */
export interface PublicReportFields {
  /** Numeric department id; the public page holds it as a string. */
  department: number;
  subcategory: number;
  campus: number;
  title: string;
  location: string;
  description: string;
  /** ISO timestamp of when it happened. */
  occurredAt: string;
  latitude?: number;
  longitude?: number;
  accuracy?: number;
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
   * Only anonymous reports get one. The server's code wins; the one generated
   * here is the fallback for a backend that does not mint them.
   */
  trackingCode: string | null;
  /** The team that owns the report, when the server names it. */
  departmentName: string | null;
  anonymous: boolean;
}

/** Ambiguous characters are left out so a code can be read over the phone. */
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 6;

/** A fresh tracking code for an anonymous report. */
export function newTrackingCode(): string {
  let code = "";
  for (let index = 0; index < CODE_LENGTH; index += 1) {
    code += CODE_ALPHABET[randomIndex()];
  }
  return code;
}

function randomIndex(): number {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.getRandomValues === "function"
  ) {
    const buffer = new Uint32Array(1);
    crypto.getRandomValues(buffer);
    return buffer[0] % CODE_ALPHABET.length;
  }
  return Math.floor(Math.random() * CODE_ALPHABET.length);
}

function reportFormData(
  fields: PublicReportFields,
  trackingCode: string | null
): FormData {
  const form = new FormData();
  form.append("department", String(fields.department));
  form.append("subcategory", String(fields.subcategory));
  form.append("campus", String(fields.campus));
  form.append("title", fields.title);
  form.append("location", fields.location);
  form.append("description", fields.description);
  form.append("occurred_at", fields.occurredAt);
  form.append("anonymous", fields.anonymous ? "true" : "false");

  if (fields.latitude !== undefined) {
    form.append("latitude", String(fields.latitude));
  }
  if (fields.longitude !== undefined) {
    form.append("longitude", String(fields.longitude));
  }
  if (fields.accuracy !== undefined) {
    form.append("accuracy", String(fields.accuracy));
  }

  if (!fields.anonymous) {
    if (fields.name) form.append("reporter_name", fields.name);
    if (fields.phone) form.append("reporter_phone", fields.phone);
    if (fields.email) form.append("reporter_email", fields.email);
    if (fields.role) form.append("reporter_role", fields.role);
  }

  if (trackingCode) form.append("tracking_code", trackingCode);

  for (const file of fields.attachments ?? []) {
    form.append("attachments", file);
  }

  return form;
}

function readText(source: Record<string, unknown>, ...names: string[]) {
  for (const name of names) {
    const value = source[name];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return null;
}

interface ReceiptFallback {
  departmentName: string | null;
  anonymous: boolean;
  trackingCode: string | null;
}

function readReceipt(payload: unknown, fallback: ReceiptFallback) {
  const source =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};

  const ticketNumber = readText(
    source,
    "ticket_number",
    "ticketNumber",
    "reference",
    "number"
  );
  if (!ticketNumber) {
    throw new Error(
      "Your report arrived, but no ticket number came back. Please contact the school office before sending it again."
    );
  }

  const trackingCode = readText(source, "tracking_code", "trackingCode");
  return {
    ticketNumber,
    trackingCode: trackingCode ?? fallback.trackingCode,
    departmentName:
      readText(source, "department_name", "departmentName") ??
      fallback.departmentName,
    anonymous: fallback.anonymous,
  } satisfies PublicReportReceipt;
}

/**
 * Sends the report and returns the reference shown in the confirmation
 * pop-up. Rejects with the normalised API error so the caller can say what
 * went wrong.
 */
export async function submitPublicReport(
  fields: PublicReportFields
): Promise<PublicReportReceipt> {
  const trackingCode = fields.anonymous ? newTrackingCode() : null;

  let payload: unknown;
  try {
    const { data } = await apiClient.post<unknown>(
      "/incidents/",
      reportFormData(fields, trackingCode),
      { headers: { "Content-Type": "multipart/form-data" } }
    );
    payload = data;
  } catch (error) {
    throw toApiError(error);
  }

  return readReceipt(payload, {
    departmentName: null,
    anonymous: fields.anonymous,
    trackingCode,
  });
}

/** The sentence to show when {@link submitPublicReport} fails. */
export function failureMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return "Your report could not be sent. Check your connection and try again.";
}
