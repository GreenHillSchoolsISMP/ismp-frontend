import { apiClient } from "./client";

/**
 * The service completion certificate, as the ISMP API returns it.
 *
 * A certificate is born when a service request is resolved, is signed by the
 * Action Officer and then by the Supervisor/Head, and only then is approved.
 * There is no "delivered" state: approval is the end of the story.
 *
 * Every shape below mirrors `ismp/certificate_api.py` exactly, so the pages
 * never have to guess a key name.
 */
export type CertificateStatus =
  | "awaiting_officer"
  | "awaiting_supervisor"
  | "awaiting_head"
  | "returned_for_changes"
  | "approved";

export type CertificateSignatureRole = "officer" | "supervisor" | "head";

export type CertificateSignatureMethod = "drawn" | "typed" | "uploaded";

export type SupervisorReviewResult = "satisfactory" | "needs_follow_up";

export interface CertificateWorkDoneRow {
  description: string;
  quantity: string;
}

export interface CertificateServiceDetails {
  department: string;
  campus: string;
  location: string;
  nature_of_work: string;
  requested_by: string;
  requested_on: string | null;
  work_started_at: string | null;
  work_completed_at: string | null;
}

export interface CertificateSignature {
  role: CertificateSignatureRole;
  /** The box's caption, e.g. "Verified by: Supervisor/Head". */
  label: string;
  /** The signer's real account name, whatever method they used. */
  signer_name: string;
  method: CertificateSignatureMethod;
  signed_at: string | null;
  /** The typed text, which is drawn in the handwriting font. */
  typed_text?: string | null;
  has_image: boolean;
  image_url: string | null;
  /**
   * The ISMP role the signer actually holds, e.g. "Administrator" when an
   * administrator signed in place of the supervisor. Blank on old records, so
   * the box falls back to its own caption.
   */
  signed_as?: string | null;
  /**
   * Set when a backup signed a step, e.g. "on behalf of the Department
   * Supervisor". Blank for a normal signature.
   */
  on_behalf_of?: string | null;
  /** The signer's remark. Required for the supervisor and head steps. */
  comment?: string;
}

export interface CertificateSupervisorReview {
  result: SupervisorReviewResult | "";
  comment: string;
}

export interface CertificateCapabilities {
  edit_work_done: boolean;
  sign_as_officer: boolean;
  sign_as_supervisor: boolean;
  sign_as_head: boolean;
  return_for_changes: boolean;
  change_public_enabled: boolean;
}

/** A row in the certificates list. */
export interface CertificateSummary {
  certificate_no: string;
  status: CertificateStatus;
  status_display: string;
  request_number: string;
  nature_of_work: string;
  department: string;
  campus: string;
  officer_name: string;
  work_completed_at: string | null;
  approved_at: string | null;
  created_at: string | null;
  is_approved: boolean;
  reopened_after_approval: boolean;
  is_altered: boolean;
}

export interface CertificateList {
  count: number;
  /** How many of the listed certificates are waiting for this person's pen. */
  awaiting_my_signature: number;
  results: CertificateSummary[];
}

/** One certificate, seen by the people who keep it. */
export interface StaffCertificate extends CertificateSummary {
  service_request_id: number | null;
  altered_notice: string;
  reopened_at: string | null;
  service_details: CertificateServiceDetails;
  work_done: CertificateWorkDoneRow[];
  evidence_photo_count: number;
  supervisor_review: CertificateSupervisorReview;
  signatures: CertificateSignature[];
  /** The step waiting for a signature: "officer", "supervisor", "head" or "". */
  awaiting_step: CertificateSignatureRole | "";
  officer: { id: number | null; name: string };
  updated_at: string | null;
  content_hash: string;
  public_enabled: boolean;
  public_url: string;
  photos_url: string;
  can: CertificateCapabilities;
}

/** One certificate, on the page anyone with the link can open. */
export interface PublicCertificate {
  certificate_no: string;
  request_number: string;
  status: CertificateStatus;
  service_details: CertificateServiceDetails;
  work_done: CertificateWorkDoneRow[];
  supervisor_review: CertificateSupervisorReview;
  signatures: CertificateSignature[];
  approved_at: string | null;
  photo_count: number;
  photos_url: string | null;
  is_altered: boolean;
}

export interface CertificatePhoto {
  index: number;
  name: string;
  content_type: string;
  url: string;
}

export interface CertificatePhotoList {
  count: number;
  photos: CertificatePhoto[];
}

/** The list endpoint's filters, all optional. */
export interface CertificateFilters {
  status?: CertificateStatus | "";
  /** A request number, e.g. "SR-0012". */
  ticket?: string;
  campus?: string | number;
  /** YYYY-MM-DD. */
  from?: string;
  /** YYYY-MM-DD. */
  to?: string;
  /** Only the certificates waiting for this person's signature. */
  awaiting?: boolean;
}

const BASE = "/certificates";
const PUBLIC_BASE = "/public/certificates";

const at = (certificateNo: string) => `${BASE}/${encodeURIComponent(certificateNo)}`;

function listParams(filters: CertificateFilters): Record<string, string> {
  const params: Record<string, string> = {};
  if (filters.status) params.status = filters.status;
  if (filters.ticket) params.ticket = filters.ticket;
  if (filters.campus !== undefined && filters.campus !== "") {
    params.campus = String(filters.campus);
  }
  if (filters.from) params.from = filters.from;
  if (filters.to) params.to = filters.to;
  if (filters.awaiting) params.awaiting = "1";
  return params;
}

/** The certificates this person may keep, newest first. */
export async function fetchCertificates(
  filters: CertificateFilters = {},
  signal?: AbortSignal
): Promise<CertificateList> {
  const { data } = await apiClient.get<CertificateList>(`${BASE}/`, {
    params: listParams(filters),
    signal,
  });
  return data;
}

/** One certificate, with what the reader may do to it. */
export async function fetchCertificate(
  certificateNo: string,
  signal?: AbortSignal
): Promise<StaffCertificate> {
  const { data } = await apiClient.get<StaffCertificate>(`${at(certificateNo)}/`, { signal });
  return data;
}

/** Replaces every work-done row. Only the officer may, and only before signing. */
export async function saveWorkDone(
  certificateNo: string,
  rows: CertificateWorkDoneRow[]
): Promise<StaffCertificate> {
  const { data } = await apiClient.patch<StaffCertificate>(`${at(certificateNo)}/work-done/`, {
    work_done: rows,
  });
  return data;
}

/** What the signing dialog sends to `POST certificates/<no>/sign/`. */
export interface SignCertificateInput {
  method: CertificateSignatureMethod;
  /** Required when typing the name; the API rejects a blank one. */
  typedName?: string;
  /** Required when drawing or uploading; PNG, at most 1 MB. */
  image?: Blob | null;
  /** The person ticked "I confirm the work above". */
  confirm: boolean;
  /** The supervisor's note; required when sending the work back. */
  comment?: string;
  /** `false` on the supervisor's path sends the certificate back unsigned. */
  satisfactory?: boolean;
}

/**
 * Signs the certificate. Multiline because the signature travels as a file:
 * the API takes multipart form data, not JSON.
 */
export async function signCertificate(
  certificateNo: string,
  input: SignCertificateInput
): Promise<StaffCertificate> {
  const form = new FormData();
  form.append("confirm", input.confirm ? "1" : "0");
  form.append("method", input.method);
  if (input.typedName) form.append("typed_name", input.typedName);
  if (input.image) form.append("image", input.image, "signature.png");
  if (input.comment) form.append("comment", input.comment);
  if (input.satisfactory === false) form.append("satisfactory", "0");
  const { data } = await apiClient.post<StaffCertificate>(`${at(certificateNo)}/sign/`, form);
  return data;
}

/** Administrators switch the public link on or off. */
export async function setPublicEnabled(
  certificateNo: string,
  enabled: boolean
): Promise<StaffCertificate> {
  const { data } = await apiClient.patch<StaffCertificate>(`${at(certificateNo)}/public/`, {
    public_enabled: enabled,
  });
  return data;
}

/** The certificate behind a public link. Throws 404 when the link is not usable. */
export async function fetchPublicCertificate(
  token: string,
  signal?: AbortSignal
): Promise<PublicCertificate> {
  const { data } = await apiClient.get<PublicCertificate>(
    `${PUBLIC_BASE}/${encodeURIComponent(token)}/`,
    { signal }
  );
  return data;
}

/** The evidence photos behind a public link. */
export async function fetchPublicPhotos(
  token: string,
  signal?: AbortSignal
): Promise<CertificatePhotoList> {
  const { data } = await apiClient.get<CertificatePhotoList>(
    `${PUBLIC_BASE}/${encodeURIComponent(token)}/photos/`,
    { signal }
  );
  return data;
}

/**
 * The public token of a certificate, read from the link the API sends. The
 * staff payload does not expose the token on its own, so the link is the only
 * place it appears.
 */
export function tokenFromPublicUrl(publicUrl: string | null | undefined): string {
  if (!publicUrl) return "";
  const marker = "/verify/";
  const at = publicUrl.indexOf(marker);
  const tail = at === -1 ? publicUrl : publicUrl.slice(at + marker.length);
  return tail.split(/[?#]/)[0].replace(/\/+$/, "");
}

/**
 * The address of a finished certificate as a PDF. The browser fetches it
 * straight from the API, so the same link works on a phone and on a laptop and
 * nothing has to be printed.
 */
export function certificatePdfUrl(certificateNo: string): string {
  const path = `${at(certificateNo)}pdf/`;
  const base = apiClient.defaults.baseURL ?? "";
  return /^https?:\/\//i.test(base) ? `${base.replace(/\/+$/, "")}${path}` : path;
}
