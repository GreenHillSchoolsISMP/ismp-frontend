import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Award, Download, PenLine, ShieldCheck } from "lucide-react";
import { fetchCertificates, type CertificateSummary } from "../../api/certificates";
import { useOptionalUser } from "../../context/UserContext";
import { CERTIFICATE_PAGE_ROLES } from "../../utils/roleAccess";
import { statusWords } from "../Certificate/certificateInfo";
import "../Certificate/certificate.css";
import "./RequestCertificatePanel.css";

/**
 * The certificate of one request, on the request's own page: what state it is
 * in, and the one button the reader may press. Officers sign the work they did,
 * supervisors and heads verify it, and an administrator may do either.
 */
export function RequestCertificatePanel({ requestNumber }: { requestNumber: string }) {
  const user = useOptionalUser();
  const role = user?.profile.role ?? "";
  const mayOpen = CERTIFICATE_PAGE_ROLES.includes(role);

  const query = useQuery({
    queryKey: ["request-certificate", requestNumber],
    queryFn: ({ signal }) => fetchCertificates({ ticket: requestNumber }, signal),
    enabled: mayOpen && Boolean(requestNumber),
    retry: false,
  });

  const certificate = query.data?.results?.[0];
  if (!mayOpen || !certificate) return null;

  /** The one thing this reader may do next; null means "look only". */
  const action = (row: CertificateSummary) => {
    const waitingForOfficer =
      row.status === "awaiting_officer" || row.status === "returned_for_changes";
    if (waitingForOfficer && (role === "Campus Action Officer" || role === "Administrator")) {
      return { to: `/certificates/${row.certificate_no}`, label: "Review and sign", icon: PenLine };
    }
    if (row.status === "awaiting_supervisor" && role !== "Campus Action Officer") {
      return { to: `/certificates/${row.certificate_no}`, label: "Review and sign", icon: ShieldCheck };
    }
    if (row.is_approved) {
      return { to: `/certificates/${row.certificate_no}`, label: "View / Download", icon: Download };
    }
    return null;
  };

  const next = action(certificate);

  return (
    <section className="detail-card detail-card--block req-cert" aria-label="Certificate">
      <div className="detail-card__head">
        <h2 className="detail-card__title">
          <Award size={16} aria-hidden="true" /> Certificate
        </h2>
        <span className={`cert-chip cert-chip--${tone(certificate)}`} data-testid="request-certificate-status">
          {statusWords(certificate.status)}
        </span>
      </div>
      <p className="req-cert__line">
        <strong>{certificate.certificate_no}</strong>
        {certificate.officer_name ? ` · signed off by ${certificate.officer_name}` : ""}
      </p>
      {certificate.is_altered && (
        <p className="req-cert__flag req-cert__flag--altered">This certificate has been altered since it was signed</p>
      )}
      {certificate.reopened_after_approval && (
        <p className="req-cert__flag req-cert__flag--reopened">Ticket reopened after approval</p>
      )}
      <div className="req-cert__actions">
        {next ? (
          <Link className="bk-btn bk-btn--primary" to={next.to}>
            <next.icon size={15} aria-hidden="true" />
            {next.label}
          </Link>
        ) : (
          <Link className="bk-btn" to={`/certificates/${certificate.certificate_no}`}>
            Open certificate
          </Link>
        )}
      </div>
    </section>
  );
}

function tone(row: CertificateSummary): string {
  if (row.is_approved) return "green";
  if (row.status === "awaiting_supervisor") return "amber";
  if (row.status === "returned_for_changes") return "rose";
  return "blue";
}

export default RequestCertificatePanel;
