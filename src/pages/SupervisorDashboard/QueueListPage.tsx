import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import type { OfficerQueueItemDto, OfficerQueueQuery } from '../../api/officer';
import { useQueueList, type UseQueueListResult } from './useQueueList';
import { toSupervisorIncident } from './supervisorTickets';
import { toSupervisorRequest } from './supervisorRequests';
import { QueueStateCards, type CardKey } from './QueueStateCards';
import { rowOpen } from '../../utils/rowOpen';

const PAGE_SIZE = 25;

type ListKind = 'incident' | 'service';

const queryFor = (
  kind: ListKind,
  page: number,
  state: CardKey = 'ALL'
): OfficerQueueQuery => ({
  kind,
  ordering: '-created_at',
  page,
  pageSize: PAGE_SIZE,
  ...(state !== 'ALL' ? { state } : {}),
});

interface FrameProps {
  list: UseQueueListResult<unknown>;
  page: number;
  onPage: (page: number) => void;
  empty: string;
  children: React.ReactNode;
}

/** Loading, error, total, empty state and the pager around a table. */
function ListFrame({ list, page, onPage, empty, children }: FrameProps) {
  const totalPages = Math.max(1, Math.ceil(list.total / PAGE_SIZE));

  if (list.error) {
    return (
      <p className="gh-empty" role="alert">
        Could not load this list: {list.error}{' '}
        <button type="button" className="gh-btn-outline" onClick={list.reload}>
          Retry
        </button>
      </p>
    );
  }
  if (!list.items) {
    return <p className="gh-muted" role="status">Loading…</p>;
  }

  return (
    <>
      <p className="gh-muted" data-testid="queue-total">{list.total} in total</p>
      {list.items.length === 0 ? <p className="gh-empty">{empty}</p> : children}
      <div className="gh-pager" style={{ display: 'flex', gap: 12, alignItems: 'center', marginTop: 12 }}>
        <button
          type="button"
          className="gh-btn-outline"
          data-testid="queue-prev"
          disabled={page <= 1 || list.loading}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </button>
        <span data-testid="queue-page">Page {page} of {totalPages}</span>
        <button
          type="button"
          className="gh-btn-outline"
          data-testid="queue-next"
          disabled={page >= totalPages || list.loading}
          onClick={() => onPage(page + 1)}
        >
          Next
        </button>
      </div>
    </>
  );
}

interface PaneProps {
  page: number;
  state: CardKey;
  onPage: (page: number) => void;
  onOpen: (id: string) => void;
}

/** The dashboard's incident shape plus the status the server shows for it. */
const toListIncident = (item: OfficerQueueItemDto) => ({
  ...toSupervisorIncident(item),
  status: item.state_label,
});

function IncidentsPane({ page, state, onPage, onOpen }: PaneProps) {
  const list = useQueueList(queryFor('incident', page, state), toListIncident);
  const nameOf = (id?: string) =>
    list.technicians.find((technician) => technician.id === id)?.name ?? 'Unassigned';

  return (
  <ListFrame
      list={list}
      page={page}
      onPage={onPage}
      empty={state === 'ALL' ? 'There are no incidents yet.' : 'No incidents in this state.'}
    >
      <div className="gh-table-wrap">
        <table className="gh-table">
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Department</th><th>Status</th><th>Priority</th>
              <th>SLA</th><th>Opened</th><th>Assignee</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(list.items ?? []).map((incident) => (
              <tr key={incident.id} data-testid={`all-incident-${incident.id}`} {...rowOpen(() => onOpen(incident.id))}>
                <td className="gh-id">
                  <button type="button" className="gh-ticket-link" onClick={() => onOpen(incident.id)}>
                    {incident.id}
                  </button>
                </td>
                <td>{incident.title}</td>
                <td className="gh-muted">{incident.department}</td>
                <td>{incident.status}</td>
                <td>
                  <span className={`gh-badge ${incident.priority.toLowerCase()}`}>
                    {incident.priority}
                  </span>
                </td>
                <td>
                  <span className={`gh-sla ${incident.sla.toLowerCase().replace(' ', '-')}`}>
                    {incident.sla}
                  </span>
                </td>
                <td className="gh-muted">{incident.opened}</td>
                <td className="gh-assignee">{nameOf(incident.assigneeId)}</td>
                <td className="gh-row-actions">
                  <button
                    type="button"
                    className="gh-btn-outline"
                    data-testid={`all-incident-open-${incident.id}`}
                    aria-label={`Open ${incident.id}`}
                    onClick={() => onOpen(incident.id)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListFrame>
  );
}

function RequestsPane({ page, state, onPage, onOpen }: PaneProps) {
  const list = useQueueList(queryFor('service', page, state), toSupervisorRequest);

  return (
  <ListFrame
      list={list}
      page={page}
      onPage={onPage}
      empty={state === 'ALL' ? 'There are no service requests yet.' : 'No service requests in this state.'}
    >
      <div className="gh-table-wrap">
        <table className="gh-table">
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Service</th><th>Department</th>
              <th>Campus</th><th>Status</th><th>Requested By</th>
              <th>Requested</th><th>Assignee</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {(list.items ?? []).map((request) => (
              <tr key={request.id} data-testid={`all-request-${request.id}`} {...rowOpen(() => onOpen(request.id))}>
                <td className="gh-id">
                  <button type="button" className="gh-ticket-link" onClick={() => onOpen(request.id)}>
                    {request.id}
                  </button>
                </td>
                <td>{request.title}</td>
                <td className="gh-muted">{request.service}</td>
                <td className="gh-muted">{request.department}</td>
                <td className="gh-muted">{request.campus}</td>
                <td>{request.status}</td>
                <td className="gh-reporter">{request.reportedBy}</td>
                <td className="gh-muted">{request.requestedOn}</td>
                <td className="gh-assignee">{request.assigneeName || 'Unassigned'}</td>
                <td className="gh-row-actions">
                  <button
                    type="button"
                    className="gh-btn-outline"
                    data-testid={`all-request-open-${request.id}`}
                    aria-label={`Open request ${request.id}`}
                    onClick={() => onOpen(request.id)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ListFrame>
  );
}

/**
 * Every incident, or every service request, in the signed-in user's queue,
 * newest first, a page at a time. Opened from "View all" on the dashboard.
 */
export const QueueListPage: React.FC<{ kind: ListKind }> = ({ kind }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const [state, setState] = useState<CardKey>('ALL');

  const selectCard = (key: CardKey) => {
    setState(key);
    setPage(1);
  };

  const heading = kind === 'incident' ? 'All incidents' : 'All service requests';

  // The page before this one, or the dashboard when this page was opened directly.
  const goBack = () => {
    if (location.key === 'default') navigate('/dashboard');
    else navigate(-1);
  };

  const open = (id: string) =>
    kind === 'service'
      ? navigate(`/officer/tickets/${encodeURIComponent(id)}`, {
          state: { from: location.pathname },
        })
      : navigate(`/requests/${encodeURIComponent(id)}`, {
          state: { from: location.pathname, ticket: { id } },
        });

  return (
    <DashboardLayout title="Manage tickets" subtitle="Every ticket, newest first.">
      <div className="sd-page" />
      <div className="gh-section-head">
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button
            type="button"
            className="gh-btn-outline"
            aria-label="Back"
            onClick={goBack}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Back
          </button>
          <h2>{heading}</h2>
        </div>
      </div>

      <QueueStateCards kind={kind} active={state} onSelect={selectCard} />

      <div className="gh-card">
        {kind === 'incident' ? (
          <IncidentsPane page={page} state={state} onPage={setPage} onOpen={open} />
        ) : (
          <RequestsPane page={page} state={state} onPage={setPage} onOpen={open} />
        )}
      </div>
    </DashboardLayout>
  );
};
