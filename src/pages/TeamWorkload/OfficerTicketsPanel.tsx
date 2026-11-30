import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import {
  fetchOfficerTickets,
  type WorkloadOfficer,
  type WorkloadPeriod,
  type WorkloadTicket,
} from '../../api/teamWorkload';
import { PERIOD_LABELS, type KindView } from './workloadFormat';

interface OfficerTicketsPanelProps {
  officer: WorkloadOfficer;
  period: WorkloadPeriod;
  /** What the page was looking at when the officer was opened. */
  view: KindView;
  onClose: () => void;
}

type Tab = 'open' | 'completed';
type KindFilter = 'all' | 'incident' | 'service';

const KIND_FOR_VIEW: Record<KindView, KindFilter> = {
  all: 'all',
  incidents: 'incident',
  service_requests: 'service',
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function TicketRow({ ticket }: { ticket: WorkloadTicket }) {
  return (
    <li className={`tw-ticket${ticket.overdue ? ' is-overdue' : ''}`}>
      <div className="tw-ticket__top">
        <Link
          className="tw-ticket__number"
          to={`/officer/tickets/${encodeURIComponent(ticket.ticket_number)}`}
        >
          {ticket.ticket_number}
        </Link>
        <span className={`tw-tag tw-tag--${ticket.kind}`}>
          {ticket.kind === 'incident' ? 'Incident' : 'Service request'}
        </span>
        <span className="tw-tag">{ticket.state_label}</span>
        {ticket.priority && <span className="tw-tag">{ticket.priority}</span>}
        {ticket.overdue && <span className="tw-tag tw-tag--danger">Overdue</span>}
        {!ticket.accepted && ticket.state_label === 'Open' && (
          <span className="tw-tag tw-tag--warn">Not accepted yet</span>
        )}
      </div>
      <p className="tw-ticket__title">{ticket.title}</p>
      <p className="tw-ticket__meta">
        {[ticket.campus, ticket.department].filter(Boolean).join(' · ')}
        {' · '}Filed {formatDate(ticket.created_at)}
        {ticket.resolved_at
          ? ` · Completed ${formatDate(ticket.resolved_at)}`
          : ticket.due_at
            ? ` · Due ${formatDate(ticket.due_at)}`
            : ''}
      </p>
    </li>
  );
}

/**
 * The tickets behind one officer's numbers: what is on their desk now, or what
 * they completed in the chosen period. Read-only; each ticket links to its page.
 */
export const OfficerTicketsPanel: React.FC<OfficerTicketsPanelProps> = ({
  officer,
  period,
  view,
  onClose,
}) => {
  const [tab, setTab] = useState<Tab>('open');
  const [kind, setKind] = useState<KindFilter>(KIND_FOR_VIEW[view]);

  const query = useQuery({
    queryKey: ['team-workload-tickets', officer.id, tab, kind, period],
    queryFn: ({ signal }) =>
      fetchOfficerTickets(officer.id, { state: tab, kind, period }, signal),
  });
  const data = query.data;

  return (
    <Modal
      open
      onClose={onClose}
      title={officer.name}
      panelClassName="tw-sheet"
      footer={
        <div className="tw-sheet__actions">
          <button type="button" className="tw-sheet__btn" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <p className="tw-sheet__lead">
        {[officer.campus, officer.department].filter(Boolean).join(' · ') || 'No campus set'}
      </p>

      <div className="tw-sheet__controls">
        <div className="tw-tabs" role="tablist" aria-label="Which tickets">
          {(['open', 'completed'] as const).map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={tab === item}
              className={`tw-tab${tab === item ? ' is-active' : ''}`}
              onClick={() => setTab(item)}
            >
              {item === 'open' ? 'On their desk' : `Completed · ${PERIOD_LABELS[period]}`}
            </button>
          ))}
        </div>
        <label className="tw-sheet__kind">
          <span className="sr-only">Kind of ticket</span>
          <select
            value={kind}
            aria-label="Kind of ticket"
            onChange={(event) => setKind(event.target.value as KindFilter)}
          >
            <option value="all">Incidents and requests</option>
            <option value="incident">Incidents only</option>
            <option value="service">Service requests only</option>
          </select>
        </label>
      </div>

      {query.isLoading ? (
        <p className="tw-muted" role="status">
          Loading tickets…
        </p>
      ) : query.isError ? (
        <p className="tw-error" role="alert">
          We couldn&apos;t load these tickets.{' '}
          <button type="button" className="tw-link-btn" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : !data || data.results.length === 0 ? (
        <p className="tw-muted">
          {tab === 'open' ? 'Nothing is on this desk right now.' : 'Nothing completed in this period.'}
        </p>
      ) : (
        <>
          <p className="tw-sheet__count">
            {data.counts.incidents} {data.counts.incidents === 1 ? 'incident' : 'incidents'} ·{' '}
            {data.counts.service_requests}{' '}
            {data.counts.service_requests === 1 ? 'service request' : 'service requests'}
          </p>
          <ul className="tw-tickets">
            {data.results.map((ticket) => (
              <TicketRow key={`${ticket.kind}-${ticket.ticket_number}`} ticket={ticket} />
            ))}
          </ul>
          {data.truncated && (
            <p className="tw-muted">
              Only the first {data.results.length} are shown. Narrow the kind or the period to see
              the rest.
            </p>
          )}
        </>
      )}
    </Modal>
  );
};

export default OfficerTicketsPanel;
