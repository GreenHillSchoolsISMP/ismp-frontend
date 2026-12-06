import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { useActiveEscalations } from './activeEscalations';
import './Admindashboard.css';
import { rowOpen } from '../../utils/rowOpen';

export function ActiveEscalationsPage() {
  const navigate = useNavigate();
  const escalations = useActiveEscalations(true);

  const openTicket = (ticketNumber: string) => {
    navigate(`/requests/${encodeURIComponent(ticketNumber)}`, {
      state: { from: '/admin' },
    });
  };

  return (
    <DashboardLayout title="Active Escalations" subtitle="Breaches still open.">
      <div className="admin-escalations-back">
        <button
          type="button"
          className="admin-btn-secondary"
          onClick={() => navigate('/admin')}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back
        </button>
      </div>
      <section className="admin-table-card" aria-labelledby="all-active-escalations-title">
        <div className="admin-table-header">
          <div>
            <h3 id="all-active-escalations-title">All active escalations</h3>
            <span className="admin-escalation-count" data-testid="admin-escalation-count">
              {escalations.rows.length} active
            </span>
          </div>
        </div>

        {escalations.error && (
          <p className="sla-field-error" role="alert">
            Unable to load escalations: {escalations.error}{' '}
            <button type="button" onClick={escalations.retry}>
              Retry
            </button>
          </p>
        )}

        {escalations.rows.length > 0 ? (
          <div className="admin-table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Department</th>
                  <th>Campus</th>
                  <th>Owner</th>
                  <th>Current tier</th>
                  <th>Latest reason</th>
                  <th>Last escalated</th>
                </tr>
              </thead>
              <tbody>
                {escalations.rows.map((row) => (
                  <tr
                    key={row.ticketNumber}
                    data-testid={`admin-escalation-row-${row.ticketNumber}`}
                    {...rowOpen(() => openTicket(row.ticketNumber))}
                  >
                    <td>
                      <button
                        type="button"
                        className="admin-escalation-ticket"
                        onClick={() => openTicket(row.ticketNumber)}
                      >
                        <strong>{row.ticketNumber}</strong>
                        <span>{row.title}</span>
                      </button>
                    </td>
                    <td>{row.department}</td>
                    <td>{row.campus}</td>
                    <td>{row.owner}</td>
                    <td>
                      <span className={`admin-tier-badge tier-${row.tier}`}>
                        Tier {row.tier}
                      </span>
                    </td>
                    <td>
                      {row.reason}
                      {row.note && (
                        <small>
                          {row.escalatedBy ? `${row.escalatedBy}: ` : ''}
                          {row.note}
                        </small>
                      )}
                    </td>
                    <td>
                      {new Date(row.lastAt).toLocaleString()}
                      <small>
                        {row.events} {row.events === 1 ? 'event' : 'events'}
                      </small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="admin-escalation-empty">
            {escalations.loading
              ? 'Loading escalations…'
              : escalations.error
                ? 'Escalations are unavailable right now.'
                : 'No open tickets are escalated.'}
          </p>
        )}
        {escalations.truncated && (
          <p className="sla-field-help">Some escalations could not be loaded.</p>
        )}
      </section>
    </DashboardLayout>
  );
}

export default ActiveEscalationsPage;
