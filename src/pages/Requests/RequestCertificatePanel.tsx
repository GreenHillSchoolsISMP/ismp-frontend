import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Download, PenLine, ShieldCheck } from "lucide-react";
import {
  certificatePdfUrl,
  fetchCertificate,
  fetchCertificates,
  type CertificateSignature,
  type CertificateSignatureRole,
  type CertificateStatus,
  type CertificateSummary,
} from "../../api/certificates";
import { useOptionalUser } from "../../context/UserContext";
import { CERTIFICATE_PAGE_ROLES } from "../../utils/roleAccess";
import { statusWords } from "../Certificate/certificateInfo";
import "../Certificate/certificate.css";
import "./RequestCertificatePanel.css";

/** The three signatures a certificate collects, in the order they happen. */
const STEPS: { role: CertificateSignatureRole; title: string; by: string }[] = [
  { role: "officer", title: "Action Officer", by: "Signs while closing the work" },
  { role: "supervisor", title: "Department Supervisor", by: "Verifies the work and comments" },
  { role: "head", title: "Head of Department", by: "Approves the work and comments" },
];

/** Who may put a pen on a step, so the button reaches the right person. */
const SIGNERS: Record<CertificateSignatureRole, string[]> = {
  officer: ["Campus Action Officer", "Administrator"],
  supervisor: ["Department Supervisor", "Administrator"],
  head: ["Department Head", "Administrator"],
};

const SIGN_LABELS: Record<CertificateSignatureRole, string> = {
  officer: "Sign as Action Officer",
  supervisor: "Sign as Supervisor",
  head: "Sign as Head of Department",
};

/** The step the certificate waits for, read from its status alone. */
function stepFromStatus(status: CertificateStatus): CertificateSignatureRole | "" {
  if (status === "awaiting_officer" || status === "returned_for_changes") return "officer";
  if (status === "awaiting_supervisor") return "supervisor";
  if (status === "awaiting_head") return "head";
  return "";
}

function when(value: string | null | undefined): string {
  if (!value) return "";
  const at = new Date(value);
  return Number.isNaN(at.getTime()) ? "" : at.toLocaleDateString();
}

function tone(row: CertificateSummary): string {
  if (row.is_approved) return "green";
  if (row.status === "awaiting_supervisor" || row.status === "awaiting_head") return "amber";
  if (row.status === "returned_for_changes") return "rose";
  return "blue";
}

/**
 * The certificate of one request, on the request's own page: the steps it has
 * collected so far, and the one thing the reader may do next. The officer signs
 * the work they did, the supervisor and the head check it, and the finished
 * certificate comes back to the officer as a PDF.
 */
export function RequestCertificatePanel({ requestNumber }: { requestNumber: string }) {
  const user = useOptionalUser();
  const role = user?.profile.role ?? "";
  const mayOpen = CERTIFICATE_PAGE_ROLES.includes(role);

  const listQuery = useQuery({
    queryKey: ["request-certificate", requestNumber],
    queryFn: ({ signal }) => fetchCertificates({ ticket: requestNumber }, signal),
    enabled: mayOpen && Boolean(requestNumber),
    retry: false,
  });

  const summary = listQuery.data?.results?.[0];
  const certificateNo = summary?.certificate_no ?? "";

  // The detail carries who signed what and when; the list alone only says how
  // far the certificate has got, which is enough while the detail is loading.
  const detailQuery = useQuery({
    queryKey: ["request-certificate-detail", certificateNo],
    queryFn: ({ signal }) => fetchCertificate(certificateNo, signal),
    enabled: mayOpen && Boolean(certificateNo),
    retry: false,
  });

  if (!mayOpen || !summary) return null;

  const detail = detailQuery.data;
  const signatures = detail?.signatures ?? [];
  const awaiting = detail?.awaiting_step || stepFromStatus(summary.status);
  const canSignNow = awaiting ? SIGNERS[awaiting].includes(role) : false;
  const mayReturn =
    Boolean(detail?.can.return_for_changes) && (awaiting === "supervisor" || awaiting === "head");

  const signatureFor = (step: CertificateSignatureRole) =>
    signatures.find((entry: CertificateSignature) => entry.role === step);

  return (
    <section className="detail-card detail-card--block req-cert" aria-label="Certificate">
      <div className="detail-card__head">
        <h2 className="detail-card__title">
          <Award size={16} aria-hidden="true" /> Completion certificate
        </h2>
        <span
          className={`cert-chip cert-chip--${tone(summary)}`}
          data-testid="request-certificate-status"
        >
          {statusWords(summary.status)}
        </span>
      </div>
      <p className="req-cert__line">
        <strong>{summary.certificate_no}</strong>
        {summary.officer_name ? ` · raised by ${summary.officer_name}` : ""}
      </p>

      <ol className="req-cert__steps">
        {STEPS.map((step) => {
          const signature = signatureFor(step.role);
          let state = "";
          if (signature) state = " req-cert__step--signed";
          else if (awaiting === step.role) state = " req-cert__step--waiting";
          return (
            <li
              key={step.role}
              className={`req-cert__step${state}`}
              data-testid={`request-certificate-step-${step.role}`}
            >
              <span className="req-cert__step-name">{step.title}</span>
              {signature ? (
                <>
                  <span className="req-cert__step-who">
                    {signature.signer_name}
                    {signature.on_behalf_of ? ` — on behalf of the ${signature.on_behalf_of}` : ""}
                    {when(signature.signed_at) ? ` · ${when(signature.signed_at)}` : ""}
                  </span>
                  {signature.comment && (
                    <span className="req-cert__step-note">{signature.comment}</span>
                  )}
                </>
              ) : (
                <span className="req-cert__step-who">
                  {awaiting === step.role ? "Waiting for a signature" : step.by}
                </span>
              )}
            </li>
          );
        })}
        <li
          className={`req-cert__step${summary.is_approved ? " req-cert__step--signed" : ""}`}
          data-testid="request-certificate-step-issued"
        >
          <span className="req-cert__step-name">Issued</span>
          <span className="req-cert__step-who">
            {summary.is_approved ? "Ready to download" : "After the head of department signs"}
          </span>
        </li>
      </ol>

      {summary.is_altered && (
        <p className="req-cert__flag req-cert__flag--altered">
          This certificate has been altered since it was signed
        </p>
      )}
      {summary.reopened_after_approval && (
        <p className="req-cert__flag req-cert__flag--reopened">Ticket reopened after approval</p>
      )}

      <div className="req-cert__actions">
        <Link className="bk-btn" to={`/certificates/${summary.certificate_no}`}>
          Open certificate
        </Link>
        {canSignNow && awaiting && (
          <Link className="bk-btn bk-btn--primary" to={`/certificates/${summary.certificate_no}`}>
            <PenLine size={15} aria-hidden="true" />
            {SIGN_LABELS[awaiting]}
          </Link>
        )}
        {mayReturn && (
          <Link className="bk-btn" to={`/certificates/${summary.certificate_no}`}>
            <ShieldCheck size={15} aria-hidden="true" />
            Return for changes
          </Link>
        )}
        {summary.is_approved && (
          <a
            className="bk-btn bk-btn--primary"
            href={certificatePdfUrl(summary.certificate_no)}
            data-testid="request-certificate-download"
          >
            <Download size={15} aria-hidden="true" />
            Download certificate
          </a>
        )}
      </div>
    </section>
  );
}

export default RequestCertificatePanel;