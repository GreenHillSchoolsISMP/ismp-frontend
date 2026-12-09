import { Link } from 'react-router-dom';
import { CheckCircle2, PenLine } from 'lucide-react';
import { canSignStep } from '../pages/Certificate/certificateInfo';
import { useTicketCertificate } from '../hooks/useTicketCertificate';
import { signPath } from './CertificateSignCard';
import './CertificateCards.css';

/**
 * The message that meets the officer the moment a request is resolved or
 * completed: the work is done, and the certificate that closes it is now
 * waiting for their signature. The button is the only thing to press, and it
 * opens the certificate with the signing dialog already up.
 */
export function CertificateReadyBanner({
  ticketNumber,
  onDismiss,
}: {
  ticketNumber: string;
  onDismiss?: () => void;
}) {
  const { certificate } = useTicketCertificate(ticketNumber);
  const canSign = canSignStep(certificate?.can, certificate?.awaiting_step);
  // The button is the whole point of the message, so it is never the thing that
  // goes missing. Before the number arrives it opens the list, where this
  // certificate is the newest row; with the number it goes straight to it.
  const target = certificate ? signPath(certificate.certificate_no) : '/certificates';
  const label =
    certificate && !canSign ? 'Open the completion certificate' : 'Sign the completion certificate';

  return (
    <section
      className="cert-ready"
      role="status"
      aria-label="Completion certificate ready"
      data-testid="certificate-ready-banner"
    >
      <div className="cert-ready__text">
        <p className="cert-ready__title">
          <CheckCircle2 size={18} aria-hidden="true" />
          Work resolved — the completion certificate is ready.
        </p>
        <p className="cert-ready__hint">
          Sign it now so the supervisor can review the work and issue it.
        </p>
      </div>

      <Link className="cert-ready__btn" to={target} data-testid="certificate-ready-sign">
        <PenLine size={18} aria-hidden="true" />
        {label}
      </Link>

      {onDismiss && (
        <button type="button" className="cert-ready__dismiss" onClick={onDismiss}>
          Dismiss
        </button>
      )}
    </section>
  );
}
