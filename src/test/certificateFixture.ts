import type {
  CertificateSignature,
  CertificateSummary,
  PublicCertificate,
  StaffCertificate,
} from "../api/certificates";

/**
 * Payloads shaped exactly like `ismp/certificate_api.py`, so every certificate
 * test starts from a real answer instead of a hand-made object.
 */
export const WORK_DONE = [
  { description: "Replaced the broken downpipe", quantity: "1" },
  { description: "Repainted the gutter board", quantity: "2 m" },
];

export function certificateSignature(
  overrides: Partial<CertificateSignature> = {}
): CertificateSignature {
  return {
    role: "officer",
    label: "Completed by: Action Officer",
    signer_name: "Amina Okello",
    method: "typed",
    signed_at: "2026-03-11T09:15:00Z",
    typed_text: "Amina Okello",
    has_image: false,
    image_url: null,
    signed_as: "Campus Action Officer",
    ...overrides,
  };
}

export function certificateSummary(
  overrides: Partial<CertificateSummary> = {}
): CertificateSummary {
  return {
    certificate_no: "CC-2026-0001",
    status: "awaiting_officer",
    status_display: "Awaiting officer",
    request_number: "SR-0012",
    nature_of_work: "Roof leak over the science lab",
    department: "Facilities Management",
    campus: "Kibuli",
    officer_name: "",
    work_completed_at: "2026-03-10T15:40:00Z",
    approved_at: null,
    created_at: "2026-03-10T15:45:00Z",
    is_approved: false,
    reopened_after_approval: false,
    is_altered: false,
    ...overrides,
  };
}

export function staffCertificate(
  overrides: Partial<StaffCertificate> = {}
): StaffCertificate {
  return {
    ...certificateSummary(),
    service_request_id: 12,
    altered_notice: "",
    reopened_at: null,
    service_details: {
      department: "Facilities Management",
      campus: "Kibuli",
      location: "Science lab, first floor",
      nature_of_work: "Roof leak over the science lab",
      requested_by: "Mr. Ssemakula",
      requested_on: "2026-03-09T08:00:00Z",
      work_started_at: "2026-03-10T09:00:00Z",
      work_completed_at: "2026-03-10T15:40:00Z",
    },
    work_done: WORK_DONE,
    evidence_photo_count: 0,
    supervisor_review: { result: "", comment: "" },
    signatures: [],
    awaiting_step: "officer",
    officer: { id: 7, name: "Amina Okello" },
    updated_at: "2026-03-10T15:45:00Z",
    content_hash: "abc123",
    public_enabled: false,
    public_url: "https://ismp.example.edu/verify/tok-1234",
    photos_url: "https://ismp.example.edu/verify/tok-1234/photos",
    can: {
      edit_work_done: false,
      sign_as_officer: false,
      sign_as_supervisor: false,
      sign_as_head: false,
      return_for_changes: false,
      change_public_enabled: false,
    },
    ...overrides,
  };
}

/** A certificate every step has signed, as the public link shows it. */
export function publicCertificate(
  overrides: Partial<PublicCertificate> = {}
): PublicCertificate {
  return {
    certificate_no: "CC-2026-0001",
    request_number: "SR-0012",
    status: "approved",
    service_details: {
      department: "Facilities Management",
      campus: "Kibuli",
      location: "Science lab, first floor",
      nature_of_work: "Roof leak over the science lab",
      requested_by: "Mr. Ssemakula",
      requested_on: "2026-03-09T08:00:00Z",
      work_started_at: "2026-03-10T09:00:00Z",
      work_completed_at: "2026-03-10T15:40:00Z",
    },
    work_done: WORK_DONE,
    supervisor_review: { result: "satisfactory", comment: "Left clean and dry." },
    signatures: [
      certificateSignature(),
      certificateSignature({
        role: "supervisor",
        label: "Verified by: Department Supervisor",
        signer_name: "Peter Wanyama",
        signed_as: "Department Supervisor",
        typed_text: "Peter Wanyama",
        comment: "Left clean and dry.",
        signed_at: "2026-03-12T10:05:00Z",
      }),
      certificateSignature({
        role: "head",
        label: "Approved by: Head of Department",
        signer_name: "Grace Nabirye",
        signed_as: "Department Head",
        typed_text: "Grace Nabirye",
        comment: "Approved for the department.",
        signed_at: "2026-03-13T08:30:00Z",
      }),
    ],
    approved_at: "2026-03-13T08:30:00Z",
    photo_count: 0,
    photos_url: "https://ismp.example.edu/verify/tok-1234/photos",
    is_altered: false,
    ...overrides,
  };
}
