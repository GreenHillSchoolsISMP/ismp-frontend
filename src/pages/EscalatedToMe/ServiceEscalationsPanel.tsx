import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toApiError } from '../../api/client';
import {
  acknowledgeServiceEscalation,
  type ServiceEscalationDto,
} from '../../api/escalations';
import { formatMoment } from './escalationRows';
import { useServiceEscalations } from './useServiceEscalations';

interface ServiceEscalationsPanelProps {
  onMessage: (message: string, kind?: 'error') => void;
}

/**
 * Service requests that nobody picked up in time. A supervisor acknowledges
 * the escalation here, or opens the ticket to take it up or reassign it.
 */
export const ServiceEscalationsPanel = ({ onMessage }: ServiceEscalationsPanelProps) => {
  const navigate = useNavigate();
  const { rows, loading, failure, reload, markAcknowledged } = useServiceEscalations();
  const [pending, setPending] = useState<number | null>(null);

  const acknowledge = async (row: ServiceEscalationDto) => {
    setPending(row.id);
    try {
      const answer = await acknowledgeServiceEscalation(row.id);
      markAcknowledged(row.id, answer);
      onMessage(`${row.ticket_number} acknowledged`);
    } catch (error) {
      onMessage(
        toApiError(error).message || 'Could not acknowledge this escalation.',
        'error'
      );
    } finally {
      setPending(null);
    }
  };

  if (loading) {
    return (
      <p className="gh-empty" data-testid="service-escalations-loading">
        Loading service request escalations...
      </p>
    );
  }

  if (failure) {
    return (
      <div className="gh-card" data-testid="service-escalations-error">
        <p className="gh-empty">{failure}</p>
        <button type="button" className="etm-btn etm-btn--ghost" onClick={reload}>
          Retry
        </button>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <div className="gh-card">
        <p className="gh-empty" data-testid="service-escalations-empty">
          No service request has waited too long for someone to pick it up.
        </p>
      </div>
    );
  }

  return (
    <div className="gh-card etm-card" data-testid="service-escalations">
      <div className="etm-table-wrap">
        <table className="gh-table etm-table" id="service-escalations-table">
          <caption className="gh-sr-only">
            Service requests nobody picked up in time, newest first
          </caption>
          <thead>
            <tr>
              <th scope="col">Request</th>
              <th scope="col">Campus</th>
              <th scope="col">Tagged to</th>
              <th scope="col">Waiting since</th>
              <th scope="col">Escalated</th>
              <th scope="col">Status</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className="etm-row"
                data-testid={`service-escalation-row-${row.ticket_number}`}
              >
                <td className="etm-cell-ticket" data-label="Request">
                  <span className="gh-ticket-link">{row.ticket_number}</span>
                  <span className="etm-title" title={row.title}>
                    {row.title}
                  </span>
                </td>
                <td data-label="Campus">{row.campus || '—'}</td>
                <td data-label="Tagged to">{row.assignee_name || 'Nobody'}</td>
                <td className="gh-muted" data-label="Waiting since">
                  {formatMoment(row.unpicked_since)}
                </td>
                <td className="gh-muted" data-label="Escalated">
                  {formatMoment(row.created_at)}
                </td>
                <td data-label="Status">
                  <span className="gh-status">{row.status}</span>
                </td>
                <td className="etm-cell-actions" data-label="Actions">
                  <div className="etm-actions">
                    {row.acknowledged ? (
                      <span
                        className="gh-muted"
                        data-testid={`service-escalation-acked-${row.ticket_number}`}
                      >
                        Acknowledged
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="etm-btn"
                        data-testid={`service-escalation-ack-${row.ticket_number}`}
                        disabled={pending === row.id}
                        onClick={() => void acknowledge(row)}
                      >
                        {pending === row.id ? 'Saving...' : 'Acknowledge'}
                      </button>
                    )}
                    <button
                      type="button"
                      className="etm-btn etm-btn--ghost"
                      data-testid={`service-escalation-open-${row.ticket_number}`}
                      onClick={() =>
                        navigate(`/officer/tickets/${encodeURIComponent(row.ticket_number)}`)
                      }
                    >
                      Open
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ServiceEscalationsPanel;
