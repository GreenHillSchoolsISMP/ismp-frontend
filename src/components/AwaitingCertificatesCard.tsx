import { Link } from 'react-router-dom';
import { Award, PenLine } from 'lucide-react';
import type { CertificateSummary } from '../api/certificates';
import { signPath } from './CertificateSignCard';
import { useAwaitingCertificates } from '../hooks/useAwaitingCertificates';
import './CertificateCards.css';

interface AwaitingCertificatesCardProps {
  items: CertificateSummary[];
  count: number;
}

/**
 * "Certificates waiting for your signature (N)", the first card on a dashboard.
 *
 * Every row is a certificate this person signs, so each one carries its own
 * Sign button. Nothing waiting means no card at all.
 */
export function AwaitingCertificatesCard({ items, count }: AwaitingCertificatesCardProps) {
  if (count <= 0 || items.length === 0) return null;

  return (
    <section
      className="gh-card cert-awaiting"
      aria-label="Certificates waiting for your signature"
      data-testid="certificates-awaiting-card"
    >
      <h2 className="cert-awaiting__title">
        <Award size={18} aria-hidden="true" />
        Certificates waiting for your signature ({count})
      </h2>

      <ul className="cert-awaiting__list">
        {items.map((certificate) => (
          <li className="cert-awaiting__row" key={certificate.certificate_no}>
            <span className="cert-awaiting__no">{certificate.certificate_no}</span>
            <span className="cert-awaiting__what">
              {certificate.nature_of_work || certificate.department || 'Service completion'}
            </span>
            <span className="cert-awaiting__ticket">{certificate.request_number}</span>
            <Link
              className="cert-awaiting__sign"
              to={signPath(certificate.certificate_no)}
              aria-label={`Sign certificate ${certificate.certificate_no}`}
            >
              <PenLine size={14} aria-hidden="true" />
              Sign
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * The same card, reading its own count. A dashboard drops this in as its first
 * child and never sees the list; nothing waiting draws nothing.
 */
export function AwaitingCertificatesSection() {
  const { items, count } = useAwaitingCertificates();
  return <AwaitingCertificatesCard items={items} count={count} />;
}
