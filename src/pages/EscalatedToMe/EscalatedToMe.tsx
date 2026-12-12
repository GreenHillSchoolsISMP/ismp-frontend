import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, CircleArrowUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './escalatedToMe.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ApiNotice } from '../../components/ApiNotice';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { useUser } from '../../context/UserContext';
import { isSsoEnabled } from '../../api/sso';
import { acceptTicket } from '../../api/officer';
import { toApiError } from '../../api/client';
import { formatMoment, type EscalationRow } from './escalationRows';
import { AcceptTicketButton, type AcceptState } from './AcceptTicketButton';
import { ReassignControl } from './ReassignControl';
import {
  escalationSourceForRole,
  scopeIsComplete,
  useEscalations,
} from './useEscalations';
import { rowOpen } from '../../utils/rowOpen';
import { ServiceEscalationsPanel } from './ServiceEscalationsPanel';

const FINISHED = new Set(['RESOLVED', 'CLOSED']);
const ESCALATIONS_PREVIEW_LIMIT = 5;
const dash = '—';
/** How long the teal "Reassigned to …" chip stays before the row leaves. */
const LEAVE_DELAY_MS = 3000;

/** Roles the accept endpoint serves; a Department Head has no way in. */
const ACCEPT_ROLES = new Set([
  'Action Officer',
  'Department Supervisor',
  'Administrator',
]);

const HEAD_ACCEPT_NOTE = 'Only the assigned officer or supervisor can accept.';

const isOverdue = (row: EscalationRow) => {
  if (!row.dueAt || FINISHED.has(row.status.toUpperCase())) return false;
  const due = new Date(row.dueAt).getTime();
  return !Number.isNaN(due) && due < Date.now();
};

/**
 * The escalations addressed to the signed-in staff member, from the
 * escalation endpoint for every role: a Department Supervisor sees their
 * campus and department, a Department Head sees Tier 3 escalations for their
 * department on every campus, and an Administrator sees all of them. A ticket
 * can be accepted (which assigns it to the signed-in person) or handed to
 * another Action Officer. Nothing is sample data: every row comes from
 * the backend, and an empty answer says so.
 */
export const EscalatedToMe = () => {
  const { profile, dto } = useUser();
  const { toasts, pushToast } = useToasts();
  const navigate = useNavigate();
  const [pending, setPending] = useState<string | null>(null);
  const [acceptedHere, setAcceptedHere] = useState<Record<string, boolean>>({});
  const [showAllEscalations, setShowAllEscalations] = useState(false);
  const [view, setView] = useState<'incidents' | 'service'>('incidents');
  const leaveTimers = useRef<number[]>([]);

  const role = profile.role;
  const myId = typeof dto?.id === 'number' ? dto.id : null;
  const ssoEnabled = isSsoEnabled();
  const source = escalationSourceForRole(role);
  const scopeIsSet = scopeIsComplete(role, profile.campus, profile.department);
  const escalations = useEscalations(ssoEnabled && scopeIsSet, source);
  const { markAccepted, dropRow } = escalations;

  const mayAccept = ACCEPT_ROLES.has(role);

  // A row that leaves after a reassign holds a timer; clear them on unmount.
  useEffect(
    () => () => {
      leaveTimers.current.forEach((timer) => window.clearTimeout(timer));
    },
    []
  );

  const acceptStateFor = useCallback(
    (row: EscalationRow): AcceptState => {
      if (pending === row.key) return 'saving';
      if (!mayAccept) return 'unavailable';
      if (acceptedHere[row.key]) return 'accepted';
      if (source === 'queue') return row.acceptedAt ? 'accepted' : 'idle';
      if (!row.acknowledged) return 'idle';
      if (
        row.acknowledgedById !== null &&
        myId !== null &&
        row.acknowledgedById !== myId
      ) {
        return 'accepted-elsewhere';
      }
      return 'accepted';
    },
    [acceptedHere, mayAccept, myId, pending, source]
  );

  const accept = useCallback(
    async (row: EscalationRow) => {
      setPending(row.key);
      try {
        const answer = await acceptTicket(row.ticketNumber);
        setAcceptedHere((current) => ({ ...current, [row.key]: true }));
        markAccepted(row.key, answer.assigned_to_id ?? myId);
        pushToast(`You accepted ${row.ticketNumber}`);
      } catch (error) {
        pushToast(
          toApiError(error).message || 'Could not accept this ticket.',
          'error'
        );
      } finally {
        setPending(null);
      }
    },
    [markAccepted, myId, pushToast]
  );

  const reassigned = useCallback(
    (row: EscalationRow, name: string) => {
      pushToast(`${row.ticketNumber} reassigned to ${name}`);
      const timer = window.setTimeout(() => dropRow(row.key), LEAVE_DELAY_MS);
      leaveTimers.current.push(timer);
    },
    [dropRow, pushToast]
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

  const canSeeService =
    role === 'Department Supervisor' || role === 'Administrator';

  const viewSwitch = canSeeService ? (
    <div className="etm-switch" role="tablist" aria-label="Kind of escalation">
      <button
        type="button"
        role="tab"
        aria-selected={view === 'incidents'}
        data-testid="escalations-tab-incidents"
        onClick={() => setView('incidents')}
      >
        Incidents
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={view === 'service'}
        data-testid="escalations-tab-service"
        onClick={() => setView('service')}
      >
        Service requests
      </button>
    </div>
  ) : null;

  const shell = (body: ReactNode) => (
    <DashboardLayout title="Escalated to me">
      <div className="etm-page">
        {viewSwitch}
        {body}
      </div>
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );

  if (view === 'service' && canSeeService) {
    return shell(<ServiceEscalationsPanel onMessage={pushToast} />);
  }

  if (notices) {
    return shell(notices);
  }

  if (escalations.loading) {
    return shell(
      <p className="gh-empty" data-testid="escalations-loading">
        Loading your escalations...
      </p>
    );
  }

  const rows = escalations.rows;
  const activeRows = rows.filter((row) => !FINISHED.has(row.status.toUpperCase()));
  const visibleRows = showAllEscalations
    ? rows
    : activeRows.slice(0, ESCALATIONS_PREVIEW_LIMIT);

  return shell(
    <>
      <div className="etm-head">
        <div className="etm-head-main">
          {role === 'Administrator' && (
            <button
              type="button"
              className="etm-back"
              data-testid="escalations-dashboard-back"
              onClick={() => navigate('/admin')}
            >
              <ArrowLeft size={18} aria-hidden="true" />
              Back
            </button>
          )}
          <h2>Escalations addressed to you</h2>
        </div>
        <div className="etm-head-side">
          <span className="etm-count" data-testid="escalation-count">
            {rows.length} {rows.length === 1 ? 'escalation' : 'escalations'}
          </span>
          {(rows.length > ESCALATIONS_PREVIEW_LIMIT ||
            activeRows.length < rows.length) && (
            <button
              type="button"
              className="etm-btn etm-btn--ghost"
              data-testid="escalations-toggle"
              aria-expanded={showAllEscalations}
              aria-controls="escalations-table"
              onClick={() => setShowAllEscalations((showAll) => !showAll)}
            >
              {showAllEscalations ? 'Show fewer' : 'View all'}
            </button>
          )}
        </div>
      </div>

      {visibleRows.length === 0 ? (
        <div className="gh-card">
          <p className="gh-empty" data-testid="escalations-empty">
            {rows.length === 0
              ? 'Nothing has been escalated to you.'
              : 'No active tickets are escalated to you.'}
          </p>
        </div>
      ) : (
        <div className="gh-card etm-card">
          <div className="etm-table-wrap">
            <table className="gh-table etm-table" id="escalations-table">
              <caption className="gh-sr-only">
                Tickets escalated to you, newest first
              </caption>
              <colgroup>
                <col className="etm-col-ticket" />
                <col className="etm-col-tier" />
                <col className="etm-col-when" />
                <col className="etm-col-when" />
                <col className="etm-col-status" />
                <col className="etm-col-actions" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Ticket</th>
                  <th scope="col">Tier</th>
                  <th scope="col">Escalated</th>
                  <th scope="col">SLA due</th>
                  <th scope="col">Status</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => {
                  const ticketPath = `/incidents/${encodeURIComponent(row.ticketNumber)}`;
                  const overdue = isOverdue(row);
                  return (
                    <tr
                      key={row.key}
                      className="etm-row"
                      data-testid={`escalation-row-${row.ticketNumber}`}
                      {...rowOpen(() => navigate(ticketPath))}
                    >
                      <td className="etm-cell-ticket" data-label="Ticket">
                        <button
                          type="button"
                          className="gh-ticket-link etm-ticket-link"
                          onClick={() => navigate(ticketPath)}
                        >
                          {row.ticketNumber}
                        </button>
                        <span className="etm-title" title={row.title}>
                          {row.title}
                        </span>
                      </td>
                      <td data-label="Tier">
                        <span
                          className="gh-badge"
                          data-testid={`escalation-tier-${row.ticketNumber}`}
                        >
                          {row.tier === null ? dash : `Tier ${row.tier}`}
                        </span>
                      </td>
                      <td className="gh-muted" data-label="Escalated">
                        {formatMoment(row.raisedAt)}
                      </td>
                      <td
                        className={overdue ? 'etm-overdue' : 'gh-muted'}
                        data-label="SLA due"
                        data-testid={`escalation-sla-${row.ticketNumber}`}
                        title={
                          overdue
                            ? 'Past its response or resolution target'
                            : undefined
                        }
                      >
                        {formatMoment(row.dueAt)}
                      </td>
                      <td data-label="Status">
                        <span className="gh-status">{row.status}</span>
                      </td>
                      <td className="etm-cell-actions" data-label="Actions">
                        <div className="etm-actions">
                          <AcceptTicketButton
                            state={acceptStateFor(row)}
                            testId={`escalation-accept-${row.ticketNumber}`}
                            unavailableReason={
                              mayAccept ? undefined : HEAD_ACCEPT_NOTE
                            }
                            onAccept={() => void accept(row)}
                          />
                          {!FINISHED.has(row.status.toUpperCase()) ? (
                            <ReassignControl
                              key={row.key}
                              ticketNumber={row.ticketNumber}
                              testId={`escalation-reassign-${row.ticketNumber}`}
                              onReassigned={(person) =>
                                reassigned(row, person.name)
                              }
                              onError={(message) => pushToast(message, 'error')}
                            />
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="gh-muted etm-hint">
        <CircleArrowUp size={14} aria-hidden="true" /> An escalation is raised
        automatically when a ticket passes its response or resolution target.
      </p>
    </>
  );
};

export default EscalatedToMe;
