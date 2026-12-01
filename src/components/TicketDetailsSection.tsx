import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { fetchTicketDetails, type TicketDetailsDto } from '../api/ticketDetails';
import { toApiError } from '../api/client';
import './TicketDetailsSection.css';

const when = (value: string | null) =>
  value ? new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : null;

interface Props {
  ticketNumber: string;
  /** Hide the description when the page already shows its own. */
  withoutDescription?: boolean;
}

/**
 * What a ticket page shows beyond the summary: the description, the key dates,
 * the category and place, who raised it and how to reach them, how it was
 * resolved and everything that was done to it. It is laid out as plain labels
 * and values, the same way the officer's ticket page is, and says "requested"
 * for a service request and "reported" for an incident. It loads from the
 * server, so it works for any ticket the person may open.
 */
export function TicketDetailsSection({ ticketNumber, withoutDescription = false }: Props) {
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

  const isRequest = details.kind === 'service';
  const dates: [string, string | null][] = [
    [isRequest ? 'Requested on' : 'Reported on', when(details.created_at)],
    ['Due by', when(details.sla_due_at)],
    ['Picked up', when(details.accepted_at)],
    ['Resolved', when(details.resolved_at)],
    ['Closed', when(details.closed_at)],
  ];

  return (
    <div className="td-details">
      <dl className="td-fields">
        {!withoutDescription && (
          <div className="td-field td-field--wide">
            <dt>Description</dt>
            <dd className="td-description">{details.description || 'No description was given.'}</dd>
          </div>
        )}
        {dates
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div className="td-field" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        {details.category && (
          <div className="td-field">
            <dt>Category</dt>
            <dd>{details.category}</dd>
          </div>
        )}
        {!isRequest && (
          <div className="td-field">
            <dt>Location</dt>
            <dd>{details.location || 'Not recorded'}</dd>
          </div>
        )}
        <div className="td-field td-field--wide td-reporter">
          <dt>{isRequest ? 'Requested by' : 'Reported by'}</dt>
          <dd>
            <span>{details.raised_by}</span>
            {details.raised_by_email && <a href={`mailto:${details.raised_by_email}`}>{details.raised_by_email}</a>}
            {details.raised_by_phone && <a href={`tel:${details.raised_by_phone}`}>{details.raised_by_phone}</a>}
            {details.source.toLowerCase() === 'public form' && <span className="td-chip">Public form</span>}
          </dd>
        </div>
      </dl>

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
