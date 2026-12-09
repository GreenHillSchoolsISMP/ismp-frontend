import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download, PenLine, Printer, ShieldCheck } from "lucide-react";
import { toApiError } from "../../api/client";
import {
  certificatePdfUrl,
  fetchCertificate,
  setPublicEnabled,
  tokenFromPublicUrl,
} from "../../api/certificates";
import { DashboardLayout } from "../../components/DashboardLayout";
import { PageBackButton } from "../../components/PageBackButton";
import { useTransientMessage } from "../../hooks/useTransientMessage";
import { CertificateSheetView } from "./CertificateSheetView";
import { SignDialog } from "./SignDialog";
import { WorkDoneEditor } from "./WorkDoneEditor";
import {
  canSignStep,
  nextStepWords,
  sheetFromStaff,
  signableStep,
  signingWords,
} from "./certificateInfo";
import "../../pages/Certificate/certificate.css";

type SigningRole = "officer" | "supervisor" | "head";

export function CertificatePage() {
  const { certificateNo = "" } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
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

  const autoSign = certificate ? signableStep(certificate.can) : "";

  // Every "Sign certificate" button in the app lands here with ?sign=1, so the
  // dialog is already open when the page appears.
  useEffect(() => {
    if (!autoSign || signingRole || searchParams.get("sign") !== "1") return;
    setSigningRole(autoSign);
    setSearchParams({}, { replace: true });
  }, [autoSign, signingRole, searchParams, setSearchParams]);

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
      <DashboardLayout title="Certificate" hint="Loading the certificate…">
        <p className="bk-muted cert-page__state">Loading the certificate…</p>
      </DashboardLayout>
    );
  }

  if (query.isError || !certificate) {
    const message = query.error ? toApiError(query.error).message : "No such certificate.";
    return (
      <DashboardLayout title="Certificate" hint="This certificate could not be opened.">
        <PageBackButton onClick={() => navigate("/certificates")} label="Back to certificates" />
        <p className="sign-error" role="alert">
          {message}
        </p>
        <button type="button" className="bk-btn" onClick={() => navigate("/certificates")}>
          Back to certificates
        </button>
      </DashboardLayout>
    );
  }

  const can = certificate.can;
  const signingState = {
    status: certificate.status,
    awaitingStep: certificate.awaiting_step,
    canSign: canSignStep(can, certificate.awaiting_step),
  };
  const signRole = signableStep(can);

  return (
    <DashboardLayout
      title={`Certificate ${certificate.certificate_no}`}
      hint={nextStepWords(signingState)}
      actions={
        <>
          {signRole === "officer" && (
            <button
              type="button"
              className="bk-btn bk-btn--primary"
              onClick={() => setSigningRole("officer")}
            >
              <PenLine size={15} aria-hidden="true" />
              Sign as Action Officer
            </button>
          )}

          {signRole === "supervisor" && (
            <button
              type="button"
              className="bk-btn bk-btn--primary"
              onClick={() => setSigningRole("supervisor")}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Review and sign
            </button>
          )}

          {signRole === "head" && (
            <button
              type="button"
              className="bk-btn bk-btn--primary"
              onClick={() => setSigningRole("head")}
            >
              <ShieldCheck size={15} aria-hidden="true" />
              Sign as Head of Department
            </button>
          )}

          {certificate.is_approved && (
            <a
              className="bk-btn"
              href={certificatePdfUrl(certificate.certificate_no)}
              data-testid="certificate-download"
            >
              <Download size={15} aria-hidden="true" />
              Download PDF
            </a>
          )}
        </>
      }
    >
      <div className="cert-page" data-testid="certificate-page">
        <PageBackButton onClick={() => navigate("/certificates")} label="Back to certificates" />

        <div className="cert-toolbar no-print">
          <span className="cert-toolbar__status" data-testid="certificate-signing-state">
            {signingWords(signingState)}
          </span>

          <span className="cert-toolbar__spacer" />

          <button type="button" className="bk-btn" onClick={() => window.print()}>
            <Printer size={15} aria-hidden="true" />
            Print
          </button>

          {can.change_public_enabled && (
            <button type="button" className="bk-btn" onClick={togglePublic} disabled={publicBusy}>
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
    </DashboardLayout>
  );
}

export default CertificatePage;
