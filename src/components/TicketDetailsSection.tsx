import { useEffect, useState } from 'react';
import { Clock3, Mail, Phone, User } from 'lucide-react';
import { fetchTicketDetails, type TicketDetailsDto } from '../api/ticketDetails';
import { toApiError } from '../api/client';
import './TicketDetailsSection.css';

const when = (value: string | null) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : null;

interface Props {
  ticketNumber: string;
  /** Hide the description when the page already shows its own. */
  withoutDescription?: boolean;
  /** Leave out the envelope icon beside the requester's email. */
  hideEmailIcon?: boolean;
}

/**
 * What a ticket page shows beyond the summary: the description, who raised it
 * and how to reach them, the key dates, how it was resolved and everything
 * that was done to it. It loads from the server, so it works for any ticket
 * the person may open, however they got to the page.
 */
export function TicketDetailsSection({
  ticketNumber,
  withoutDescription = false,
  hideEmailIcon = false,
}: Props) {
  const [details, setDetails] = useState<TicketDetailsDto | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setDetails(null);
    setError('');
    fetchTicketDetails(ticketNumber, controller.signal)
      .then(setDetails)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(toApiError(cause).message);
      });
    return () => controller.abort();
  }, [ticketNumber]);

  if (error) {
    return (
      <p className="td-note td-note--error" role="alert">
        Could not load the ticket details: {error}
      </p>
    );
  }
  if (!details) {
    return (
      <p className="td-note" role="status">
        Loading the ticket details…
      </p>
    );
  }

  const dates: [string, string | null][] = [
    ['Reported', when(details.created_at)],
    ['Picked up', when(details.accepted_at)],
    ['Due by', when(details.sla_due_at)],
    ['Resolved', when(details.resolved_at)],
    ['Closed', when(details.closed_at)],
  ];

  return (
    <div className="td-details">
      {!withoutDescription && (
        <section className="td-card" aria-label="Description">
          <h4>Description</h4>
          <p className="td-description">{details.description || 'No description was given.'}</p>
        </section>
      )}

      <div className="td-two">
        <section className="td-card" aria-label="Raised by">
          <h4>Raised by</h4>
          <p className="td-person">
            <User size={15} aria-hidden="true" />
            <strong>{details.raised_by}</strong>
            <span className="td-chip">{details.source}</span>
          </p>
          {details.raised_by_email && (
            <p className="td-contact">
              {!hideEmailIcon && <Mail size={14} aria-hidden="true" />}
              <a href={`mailto:${details.raised_by_email}`}>{details.raised_by_email}</a>
            </p>
          )}
          {details.raised_by_phone && (
            <p className="td-contact">
              <Phone size={14} aria-hidden="true" />
              <a href={`tel:${details.raised_by_phone}`}>{details.raised_by_phone}</a>
            </p>
          )}
        </section>

        <section className="td-card" aria-label="Key dates">
          <h4>Key dates</h4>
          <dl className="td-dates">
            {dates
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
        </section>
      </div>

      {details.resolution_summary && (
        <section className="td-card td-card--good" aria-label="How it was resolved">
          <h4>How it was resolved</h4>
          <p className="td-description">{details.resolution_summary}</p>
        </section>
      )}

      <section className="td-card" aria-label="History">
        <h4>History</h4>
        {details.history.length === 0 ? (
          <p className="td-note">Nothing has been done to this ticket yet.</p>
        ) : (
          <ol className="td-history">
            {details.history.map((row, index) => (
              <li key={`${row.at}-${index}`}>
                <span className="td-dot" aria-hidden="true">
                  <Clock3 size={12} />
                </span>
                <div>
                  <p>
                    <strong>{row.label}</strong>
                    {row.change ? <span className="td-change"> · {row.change}</span> : null}
                  </p>
                  <p className="td-meta">
                    {row.by}
                    {row.role ? ` (${row.role})` : ''} · {when(row.at)}
                  </p>
                  {row.reason && <p className="td-reason">“{row.reason}”</p>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
