import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { fetchPublicCertificate } from "../../api/certificates";
import { CertificateSheetView } from "../Certificate/CertificateSheetView";
import { sheetFromPublic } from "../Certificate/certificateInfo";
import { useNoindex } from "./useNoindex";
import { VerifyFrame, VerifyUnavailable } from "./VerifyFrame";

/**
 * /verify/:token — the approved certificate, for anybody holding the link.
 * It never asks who the visitor is, and never sends them to sign in.
 */
export function VerifyCertificate() {
  const { token = "" } = useParams();
  useNoindex();

  const query = useQuery({
    queryKey: ["public-certificate", token],
    queryFn: ({ signal }) => fetchPublicCertificate(token, signal),
    enabled: Boolean(token),
    retry: false,
  });

  if (query.isLoading) {
    return (
      <VerifyFrame eyebrow="GreenHill Schools · ISMP" title="Service completion certificate">
        <p className="verify-loading">Loading the certificate…</p>
      </VerifyFrame>
    );
  }

  const certificate = query.data;
  if (query.isError || !certificate) {
    return <VerifyUnavailable />;
  }

  return (
    <VerifyFrame
      eyebrow={`GreenHill Schools · ISMP · ${certificate.request_number}`}
      title="Service completion certificate"
    >
      <CertificateSheetView sheet={sheetFromPublic(certificate, token)} />
    </VerifyFrame>
  );
}

export default VerifyCertificate;
