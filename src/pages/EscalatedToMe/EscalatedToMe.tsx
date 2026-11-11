import { useCallback, useState, type ReactNode } from 'react';
import { CircleArrowUp } from 'lucide-react';
import './escalatedToMe.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ApiNotice } from '../../components/ApiNotice';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { useUser } from '../../context/UserContext';
import { isSsoEnabled } from '../../api/sso';
import { acknowledgeSlaEscalation } from '../../api/escalations';
import { toApiError } from '../../api/client';
import { formatMoment, type EscalationRow } from './escalationRows';
import {
  escalationSourceForRole,
  scopeIsComplete,
  useEscalations,
} from './useEscalations';

const dash = '—';

/**
 * The escalations addressed to the signed-in staff member.
 *
 * A Department Supervisor reads the escalation queue and may acknowledge each
 * escalation; a Department Head and an Administrator read the department queue
 * and see the tickets that carry an escalation tier. Nothing is sample data:
 * every row comes from the backend, and an empty answer says so.
 */
export const EscalatedToMe = () => {
  const { profile } = useUser();
  const { toasts, pushToast } = useToasts();
  const [pending, setPending] = useState<string | null>(null);

  const role = profile.role;
  const ssoEnabled = isSsoEnabled();
  const source = escalationSourceForRole(role);
  const scopeIsSet = scopeIsComplete(role, profile.campus, profile.department);
  const escalations = useEscalations(ssoEnabled && scopeIsSet, source);

  const acknowledge = useCallback(
    async (row: EscalationRow) => {
      if (row.escalationId === null) return;
      setPending(row.key);
      try {
        await acknowledgeSlaEscalation(row.escalationId);
        escalations.markAcknowledged(row.key);
        pushToast(`${row.ticketNumber} acknowledged`);
      } catch (error) {
        pushToast(
          toApiError(error).message || 'Could not acknowledge this escalation',
          'error'
        );
      } finally {
        setPending(null);
      }
    },
    [escalations, pushToast]
  );

  const notices = (() => {
    if (!scopeIsSet) {
      return (
        <ApiNotice
          title="Your campus and department are missing"
          message="Ask your administrator to set your campus and department"
          testId="escalations-missing-scope"
        />
      );
    }
    if (!ssoEnabled) {
      return (
        <ApiNotice
          title="Sign-in required"
          message="Escalations are read from the ticket service, which needs a signed-in session. Ask your administrator to turn on single sign-on for ISMP."
          testId="escalations-sign-in-required"
        />
      );
    }
    const failure = escalations.failure;
    if (!failure) return null;
    if (failure.status === 401) {
      return (
        <ApiNotice
          title="Sign-in required"
          message="Your session is missing or has expired. Sign in again to load your escalations."
          onRetry={escalations.reload}
          testId="escalations-sign-in-required"
        />
      );
    }
    if (failure.status === 403) {
      return (
        <ApiNotice
          title="No access to these escalations"
          message={failure.message}
          onRetry={escalations.reload}
          testId="escalations-no-access"
        />
      );
    }
    return (
      <ApiNotice
        title="Could not load your escalations"
        message={failure.message}
        onRetry={escalations.reload}
        testId="escalations-load-error"
      />
    );
  })();

  const scopeLabel = [profile.campus, profile.department].filter(Boolean).join(' · ');

  const shell = (body: ReactNode, subtitle: string) => (
    <DashboardLayout title="Escalated to me" subtitle={subtitle}>
      <div className="etm-page" />
      {body}
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );

  if (notices) {
    return shell(notices, `${role}${scopeLabel ? ` | ${scopeLabel}` : ''}`);
  }

  if (escalations.loading) {
    return shell(
      <p className="gh-empty" data-testid="escalations-loading">
        Loading your escalations...
      </p>,
      `${role}${scopeLabel ? ` | ${scopeLabel}` : ''}`
    );
  }

  const rows = escalations.rows;

  return shell(
    <>
      <div className="gh-section-head">
        <h2>Escalations addressed to you</h2>
        <span className="gh-muted" data-testid="escalation-count">
          {rows.length} {rows.length === 1 ? 'escalation' : 'escalations'}
        </span>
      </div>

      {rows.length === 0 ? (
        <div className="gh-card">
          <p className="gh-empty" data-testid="escalations-empty">
            Nothing has been escalated to you.
          </p>
        </div>
      ) : (
        <div className="gh-card">
          <div className="gh-table-wrap">
            <table className="gh-table">
              <caption className="gh-sr-only">
                Tickets escalated to you, newest first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Ticket</th>
                  <th scope="col">Incident</th>
                  <th scope="col">Why</th>
                  <th scope="col">Tier</th>
                  <th scope="col">Escalated</th>
                  <th scope="col">SLA due</th>
                  <th scope="col">Status</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.key} data-testid={`escalation-row-${row.ticketNumber}`}>
                    <td className="gh-id">{row.ticketNumber}</td>
                    <td>{row.title}</td>
                    <td className="gh-muted">{row.reason}</td>
                    <td>
                      <span className="gh-badge" data-testid={`escalation-tier-${row.ticketNumber}`}>
                        {row.tier === null ? dash : `Tier ${row.tier}`}
                      </span>
                    </td>
                    <td className="gh-muted">{formatMoment(row.raisedAt)}</td>
                    <td className="gh-muted">{formatMoment(row.dueAt)}</td>
                    <td>
                      <span className="gh-status">{row.status}</span>
                    </td>
                    <td>
                      {row.escalationId !== null && !row.acknowledged ? (
                        <button
                          type="button"
                          className="gh-btn-outline"
                          data-testid={`escalation-ack-${row.ticketNumber}`}
                          disabled={pending === row.key}
                          onClick={() => void acknowledge(row)}
                        >
                          {pending === row.key ? 'Saving...' : 'Acknowledge'}
                        </button>
                      ) : (
                        <span
                          className="gh-muted"
                          data-testid={`escalation-ack-state-${row.ticketNumber}`}
                        >
                          {row.acknowledged ? 'Acknowledged' : dash}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="gh-muted etm-hint">
        <CircleArrowUp size={14} aria-hidden="true" /> An escalation is raised automatically when a
        ticket passes its response or resolution target.
      </p>
    </>,
    `${role}${scopeLabel ? ` | ${scopeLabel}` : ''}`
  );
};

export default EscalatedToMe;
