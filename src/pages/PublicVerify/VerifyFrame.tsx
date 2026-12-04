import type { ReactNode } from "react";
import { Download } from "lucide-react";
import { CREST_IMAGE } from "../PublicReport/publicAssets";
import "../Certificate/certificate.css";
import "./publicVerify.css";

interface VerifyFrameProps {
  /** What the page is, above the certificate number. */
  eyebrow: string;
  title: string;
  children: ReactNode;
  /** Hide "Download PDF" when there is nothing to download. */
  printable?: boolean;
  aside?: ReactNode;
}

/**
 * The shell of a page behind a public link. No banner and no side menu, just
 * the crest, a way to print, and the certificate.
 */
export function VerifyFrame({
  eyebrow,
  title,
  children,
  printable = true,
  aside,
}: VerifyFrameProps) {
  return (
    <div className="verify-page">
      <header className="verify-head no-print">
        <img className="verify-head__crest" src={CREST_IMAGE} alt="" aria-hidden="true" />
        <div className="verify-head__titles">
          <p className="verify-head__eyebrow">{eyebrow}</p>
          <h1 className="verify-head__title">{title}</h1>
        </div>
        <div className="verify-head__actions">
          {aside}
          {printable && (
            <button
              type="button"
              className="bk-btn bk-btn--primary"
              onClick={() => window.print()}
            >
              <Download size={15} aria-hidden="true" />
              Download PDF
            </button>
          )}
        </div>
      </header>

      <main className="verify-body">{children}</main>

      <footer className="verify-foot">
        Checked against GreenHill ISMP · <span>This page is read only.</span>
      </footer>
    </div>
  );
}

/** The friendly page every unusable link leads to. */
export function VerifyUnavailable({ detail }: { detail?: string }) {
  return (
    <VerifyFrame eyebrow="GreenHill Schools · ISMP" title="Certificates" printable={false}>
      <section className="verify-missing" role="alert" data-testid="verify-unavailable">
        <h2>This certificate link is not available</h2>
        <p>
          The link may have been switched off, or the certificate it pointed at may not
          have been approved yet. Ask the school office for a fresh link.
        </p>
        {detail && <p className="verify-missing__detail">{detail}</p>}
      </section>
    </VerifyFrame>
  );
}

export default VerifyFrame;
