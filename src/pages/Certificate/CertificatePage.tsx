import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, PenLine, Printer, ShieldCheck } from "lucide-react";
import { toApiError } from "../../api/client";
import {
  fetchCertificate,
  setPublicEnabled,
  tokenFromPublicUrl,
} from "../../api/certificates";
import { PageBanner } from "../../components/PageBanner";
import { PageBackButton } from "../../components/PageBackButton";
import { useTransientMessage } from "../../hooks/useTransientMessage";
import { CertificateSheetView } from "./CertificateSheetView";
import { SignDialog } from "./SignDialog";
import { WorkDoneEditor } from "./WorkDoneEditor";
import { sheetFromStaff, statusWords } from "./certificateInfo";
import "../../pages/Certificate/certificate.css";

type SigningRole = "officer" | "supervisor";

export function CertificatePage() {
  const { certificateNo = "" } = useParams();
  const navigate = useNavigate();
  const [signingRole, setSigningRole] = useState<SigningRole | null>(null);
  const [notice, setNotice] = useTransientMessage();
  const [actionError, setActionError] = useState("");
  const [publicBusy, setPublicBusy] = useState(false);

  const query = useQuery({
    queryKey: ["certificate", certificateNo],
    queryFn: ({ signal }) => fetchCertificate(certificateNo, signal),
    enabled: Boolean(certificateNo),
    retry: false,
  });

  const certificate = query.data;
  const acceptCertificate = useCallback(() => {
    void query.refetch();
  }, [query]);

  const token = useMemo(
    () => (certificate ? tokenFromPublicUrl(certificate.public_url) : ""),
    [certificate]
  );

  const togglePublic = async () => {
    if (!certificate) return;
    setPublicBusy(true);
    setActionError("");
    try {
      await setPublicEnabled(certificate.certificate_no, !certificate.public_enabled);
      await query.refetch();
      setNotice(
        certificate.public_enabled ? "Public link turned off." : "Public link turned on."
      );
    } catch (caught) {
      setActionError(toApiError(caught).message);
    } finally {
      setPublicBusy(false);
    }
  };

  if (query.isLoading) {
    return (
      <div className="cert-page">
        <PageBanner title="Certificate" subtitle="Loading the certificate…" />
        <p className="bk-muted cert-page__state">Loading the certificate…</p>
      </div>
    );
  }

  if (query.isError || !certificate) {
    const message = query.error ? toApiError(query.error).message : "No such certificate.";
    return (
      <div className="cert-page">
        <PageBanner title="Certificate" />
        <PageBackButton onClick={() => navigate("/certificates")} label="Back to certificates" />
        <p className="sign-error" role="alert">
          {message}
        </p>
        <button type="button" className="bk-btn" onClick={() => navigate("/certificates")}>
          Back to certificates
        </button>
      </div>
    );
  }

  const can = certificate.can;

  return (
    <div className="cert-page">
      <PageBanner
        title={`Certificate ${certificate.certificate_no}`}
        subtitle={`${certificate.request_number} · ${statusWords(certificate.status)}`}
        actions={
          <button type="button" className="bk-btn bk-btn--primary" onClick={() => window.print()}>
            <Download size={15} aria-hidden="true" />
            Download PDF
          </button>
        }
      />
      <PageBackButton onClick={() => navigate("/certificates")} label="Back to certificates" />

      <div className="cert-toolbar no-print">
        <button type="button" className="bk-btn" onClick={() => window.print()}>
          <Printer size={15} aria-hidden="true" />
          Print
        </button>

        {can.sign_as_officer && (
          <button
            type="button"
            className="bk-btn bk-btn--primary"
            onClick={() => setSigningRole("officer")}
          >
            <PenLine size={15} aria-hidden="true" />
            Sign as Action Officer
          </button>
        )}

        {can.sign_as_supervisor && (
          <button
            type="button"
            className="bk-btn bk-btn--primary"
            onClick={() => setSigningRole("supervisor")}
          >
            <ShieldCheck size={15} aria-hidden="true" />
            Review and sign
          </button>
        )}

        <span className="cert-toolbar__spacer" />

        {can.change_public_enabled && (
          <button
            type="button"
            className="bk-btn"
            onClick={togglePublic}
            disabled={publicBusy}
          >
            {certificate.public_enabled ? "Turn public link off" : "Turn public link on"}
          </button>
        )}
      </div>

      {notice && <p className="bk-saved no-print">{notice}</p>}
      {actionError && (
        <p className="sign-error no-print" role="alert">
          {actionError}
        </p>
      )}

      {can.edit_work_done && (
        <WorkDoneEditor
          certificate={certificate}
          onSaved={acceptCertificate}
          onNotice={setNotice}
        />
      )}

      <CertificateSheetView sheet={sheetFromStaff(certificate, token)} />

      {signingRole && (
        <SignDialog
          open
          certificate={certificate}
          as={signingRole}
          onClose={() => setSigningRole(null)}
          onSigned={() => {
            setSigningRole(null);
            setNotice("Signature saved.");
            void query.refetch();
          }}
        />
      )}
    </div>
  );
}

export default CertificatePage;
