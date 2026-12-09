import { Link } from 'react-router-dom';
import { Award, Download, PenLine } from 'lucide-react';
import { certificatePdfUrl } from '../api/certificates';
import { canSignStep, nextStepWords, signingWords } from '../pages/Certificate/certificateInfo';
import { useTicketCertificate } from '../hooks/useTicketCertificate';
import './CertificateCards.css';

/** Where the certificate page opens with its signing dialog already up. */
export const signPath = (certificateNo: string) =>
  `/certificates/${encodeURIComponent(certificateNo)}?sign=1`;

/**
 * The completion certificate for one ticket, at the top of the ticket page.
 *
 * A signer never has to go looking for the certificate: the panel names the
 * step it is waiting for, and the person holding the pen gets one big button
 * that opens the certificate at the sign step. It draws nothing at all while
 * the ticket has no certificate.
 */
export function CertificateSignCard({ ticketNumber }: { ticketNumber: string }) {
  const { certificate } = useTicketCertificate(ticketNumber);
  if (!certificate) return null;

  const canSign = canSignStep(certificate.can, certificate.awaiting_step);
  const state = {
    status: certificate.status,
    awaitingStep: certificate.awaiting_step,
    canSign,
  };

  return (
    <section
      className="gh-card cert-sign-card"
      aria-label="Completion certificate"
      data-testid="ticket-certificate-card"
    >
      <h3 className="cert-sign-card__title">
        <Award size={16} aria-hidden="true" />
        Completion certificate
      </h3>
      <p className="cert-sign-card__no">{certificate.certificate_no}</p>
      <p className="cert-sign-card__status" data-testid="ticket-certificate-status">
        {signingWords(state)}
      </p>
      <p className="cert-sign-card__hint">{nextStepWords(state)}</p>

      {canSign && (
        <Link
          className="cert-sign-card__btn"
          to={signPath(certificate.certificate_no)}
          data-testid="ticket-certificate-sign"
        >
          <PenLine size={16} aria-hidden="true" />
          Sign certificate
        </Link>
      )}

      {certificate.is_approved && (
        <a
          className="cert-sign-card__btn"
          href={certificatePdfUrl(certificate.certificate_no)}
          data-testid="ticket-certificate-download"
        >
          <Download size={16} aria-hidden="true" />
          Download certificate
        </a>
      )}
    </section>
  );
}
