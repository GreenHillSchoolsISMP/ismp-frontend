import type {
  CertificateCapabilities,
  CertificateSignature,
  CertificateSignatureRole,
  CertificateServiceDetails,
  CertificateStatus,
  CertificateSupervisorReview,
  CertificateWorkDoneRow,
  PublicCertificate,
  StaffCertificate,
} from "../../api/certificates";

/** The three boxes every certificate carries, in the order they are signed. */
export const SIGNATURE_SLOTS: {
  role: CertificateSignatureRole;
  /** What the box says at the top. */
  title: string;
  /** Who is expected to sign it. */
  expectation: string;
}[] = [
  { role: "officer", title: "Completed by", expectation: "Action Officer" },
  { role: "supervisor", title: "Verified by", expectation: "Department Supervisor" },
  { role: "head", title: "Approved by", expectation: "Head of Department" },
];

/** Everything a certificate sheet needs to draw itself, from either payload. */
export interface CertificateSheet {
  certificateNo: string;
  requestNumber: string;
  status: CertificateStatus;
  service: CertificateServiceDetails;
  workDone: CertificateWorkDoneRow[];
  review: CertificateSupervisorReview;
  signatures: CertificateSignature[];
  photoCount: number;
  /** The public link's token, for the two QR codes. */
  publicToken: string;
  altered: boolean;
  reopenedAfterApproval: boolean;
  approvedAt: string | null;
}

export const EMPTY_SERVICE_DETAILS: CertificateServiceDetails = {
  department: "",
  campus: "",
  location: "",
  nature_of_work: "",
  requested_by: "",
  requested_on: null,
  work_started_at: null,
  work_completed_at: null,
};

export function sheetFromStaff(
  certificate: StaffCertificate,
  publicToken: string
): CertificateSheet {
  return {
    certificateNo: certificate.certificate_no,
    requestNumber: certificate.request_number,
    status: certificate.status,
    service: certificate.service_details ?? EMPTY_SERVICE_DETAILS,
    workDone: certificate.work_done ?? [],
    review: certificate.supervisor_review ?? { result: "", comment: "" },
    signatures: certificate.signatures ?? [],
    photoCount: certificate.evidence_photo_count ?? 0,
    publicToken,
    altered: Boolean(certificate.is_altered),
    reopenedAfterApproval: Boolean(certificate.reopened_after_approval),
    approvedAt: certificate.approved_at,
  };
}

export function sheetFromPublic(
  certificate: PublicCertificate,
  publicToken: string
): CertificateSheet {
  return {
    certificateNo: certificate.certificate_no,
    requestNumber: certificate.request_number,
    status: certificate.status,
    service: certificate.service_details ?? EMPTY_SERVICE_DETAILS,
    workDone: certificate.work_done ?? [],
    review: certificate.supervisor_review ?? { result: "", comment: "" },
    signatures: certificate.signatures ?? [],
    photoCount: certificate.photo_count ?? 0,
    publicToken,
    altered: Boolean(certificate.is_altered),
    reopenedAfterApproval: false,
    approvedAt: certificate.approved_at,
  };
}

export function signatureFor(
  signatures: CertificateSignature[],
  role: CertificateSignatureRole
): CertificateSignature | undefined {
  return signatures.find((signature) => signature.role === role);
}

export function signedCount(sheet: Pick<CertificateSheet, "signatures">): number {
  return SIGNATURE_SLOTS.filter((slot) => signatureFor(sheet.signatures, slot.role)).length;
}

export function isApproved(sheet: Pick<CertificateSheet, "status">): boolean {
  return sheet.status === "approved";
}

export interface StatusBadge {
  /** Drives the colour of the chip. */
  tone: "green" | "amber" | "blue" | "rose";
  text: string;
}

/**
 * The chip beside the certificate number: the state of the ticket and how many
 * of the three signatures are already on it.
 */
export function statusBadge(
  sheet: Pick<CertificateSheet, "status" | "signatures">
): StatusBadge {
  const of = signedCount(sheet);
  switch (sheet.status) {
    case "approved":
      return { tone: "green", text: `Issued · ${of} of 3 signed` };
    case "awaiting_head":
      return { tone: "amber", text: `Awaiting head of department · ${of} of 3 signed` };
    case "awaiting_supervisor":
      return { tone: "amber", text: `Awaiting supervisor · ${of} of 3 signed` };
    case "returned_for_changes":
      return { tone: "rose", text: "Returned for changes" };
    default:
      return { tone: "blue", text: `Awaiting officer · ${of} of 3 signed` };
  }
}

/** A short, plain reading of a status, for a list row. */
export function statusWords(status: CertificateStatus): string {
  switch (status) {
    case "approved":
      return "Issued";
    case "awaiting_head":
      return "Awaiting head of department";
    case "awaiting_supervisor":
      return "Awaiting supervisor";
    case "returned_for_changes":
      return "Returned for changes";
    default:
      return "Awaiting officer";
  }
}

/** The role name a step belongs to, dressed for a sentence. */
export function signerWords(step: CertificateSignatureRole | "" | undefined): string {
  switch (step) {
    case "officer":
      return "Campus Action Officer";
    case "supervisor":
      return "Department Supervisor";
    case "head":
      return "Head of Department";
    default:
      return "";
  }
}

/** Does the reader hold the pen for this certificate right now? */
export function canSignStep(
  capabilities: CertificateCapabilities | undefined,
  step: CertificateSignatureRole | "" | undefined
): boolean {
  if (!capabilities || !step) return false;
  if (step === "officer") return capabilities.sign_as_officer;
  if (step === "supervisor") return capabilities.sign_as_supervisor;
  return capabilities.sign_as_head;
}

/** The step the reader may sign right now, for a link that opens the dialog. */
export function signableStep(
  capabilities: CertificateCapabilities | undefined
): CertificateSignatureRole | "" {
  if (!capabilities) return "";
  if (capabilities.sign_as_officer) return "officer";
  if (capabilities.sign_as_supervisor) return "supervisor";
  if (capabilities.sign_as_head) return "head";
  return "";
}

export interface SigningState {
  status: CertificateStatus;
  /** The step the certificate is waiting for; blank when it is waiting for nobody. */
  awaitingStep?: CertificateSignatureRole | "";
  /** True when the reader signs that step. */
  canSign?: boolean;
}

/**
 * The one line that answers "where is this certificate?": "Waiting for your
 * signature", "Waiting for the Department Supervisor", "Issued".
 */
export function signingWords({
  status,
  awaitingStep = "",
  canSign = false,
}: SigningState): string {
  if (status === "approved") return "Issued";
  if (status === "returned_for_changes") return "Returned for changes";
  if (canSign) return "Waiting for your signature";
  const who = signerWords(awaitingStep);
  return who ? `Waiting for the ${who}` : "Not started yet";
}

/** The one line under the title telling the reader what to do next. */
export function nextStepWords({
  status,
  awaitingStep = "",
  canSign = false,
}: SigningState): string {
  if (status === "approved") {
    return "Issued and signed by all three signers — download or print it for your records.";
  }
  if (status === "returned_for_changes") {
    return canSign
      ? "The supervisor returned it for changes: fix the work done, then sign."
      : "The supervisor returned it for changes.";
  }
  if (canSign) return "Check the work done, then sign.";
  const who = signerWords(awaitingStep);
  return who ? `Waiting for the ${who}.` : "This certificate is not waiting for a signature.";
}

/** "12 Mar 2026, 14:05" — used for every date on the sheet. */
export function formatStamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "12 Mar 2026" — the footer's date and the list's dates. */
export function formatDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** What the review block says about the supervisor's decision. */
export function reviewResultWords(review: CertificateSupervisorReview): string {
  if (review.result === "satisfactory") return "Work completed satisfactorily";
  if (review.result === "needs_follow_up") return "Needs follow-up";
  return "Not reviewed yet";
}

/**
 * The address a QR code points at: the site the reader is on, so a certificate
 * printed from the school's ISMP opens on the school's ISMP.
 */
export function verifyUrl(origin: string, token: string, photos = false): string {
  const base = origin.replace(/\/+$/, "");
  return `${base}/verify/${encodeURIComponent(token)}${photos ? "/photos" : ""}`;
}
