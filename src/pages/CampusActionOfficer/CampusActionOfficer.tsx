import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  CircleCheck,
  Hand,
  Inbox,
  Pause,
  Play,
  UserRoundPlus,
  type LucideIcon,
} from 'lucide-react';
import './campusActionOfficer.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { useCan } from '../../context/UserContext';
import { resolveTicket } from '../../api/ismp';
import { toApiError } from '../../api/client';
import { CAMPUS_QUEUE_TICKETS, CURRENT_OFFICER, TECHNICIANS } from '../../data/mockData';
import type { Priority, RecentTicketStatus } from '../../types';
import { addTicketCommunication, useTicketCommunications } from '../../utils/ticketCommunications';
import { saveTicketProgress, useTicketProgress, withProgress, type OfficerTicket } from '../../utils/ticketProgress';
import { routeCampusTickets } from '../../utils/ticketRouting';
import { addWorkNote, useWorkNotes } from '../../utils/workNotes';
import { DEFAULT_STATUS_MESSAGE, statusClass, statusLabel } from './officerStatus';
import { TicketWorkPage } from './TicketWorkPage';

type QueueView = 'all' | 'unassigned' | 'mine' | 'resolved';

const VIEWS: { key: QueueView; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'mine', label: 'My Tickets' },
  { key: 'resolved', label: 'Resolved' },
];

const MATCHES: Record<QueueView, (ticket: OfficerTicket) => boolean> = {
  all: () => true,
  unassigned: (ticket) => !ticket.assigneeId,
  mine: (ticket) => ticket.assigneeId === CURRENT_OFFICER.id && ticket.status !== 'Resolved',
  resolved: (ticket) => ticket.status === 'Resolved',
};

type SortKey = 'id' | 'title' | 'priority' | 'status' | 'reportedBy' | 'reportedOn' | 'assignee';
type SortDirection = 'asc' | 'desc';
type QueueFilters = {
  search: string;
  status: 'all' | RecentTicketStatus;
  priority: 'all' | Priority;
  assignee: 'all' | string;
};

const PRIORITY_ORDER: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUS_ORDER: RecentTicketStatus[] = ['Pending', 'In Progress', 'Resolved'];

function reportedAt(ticket: OfficerTicket): number | null {
  const match = ticket.reportedOn.trim().toLowerCase().match(/^(\d+)\s*(m|min|minutes?|h|hours?|d|days?)\s*ago$/);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2];
  const secondsPerUnit = unit.startsWith('m') ? 60 : unit.startsWith('h') ? 3600 : 86400;
  return -amount * secondsPerUnit;
}

function compareTickets(
  a: OfficerTicket,
  b: OfficerTicket,
  key: SortKey,
  routing: ReturnType<typeof routeCampusTickets>
): number {
  const assigneeA = routing.get(a.id)?.resolverName ?? 'Unassigned';
  const assigneeB = routing.get(b.id)?.resolverName ?? 'Unassigned';
  switch (key) {
    case 'id':
      return a.id.localeCompare(b.id);
    case 'title':
      return a.title.trim().localeCompare(b.title.trim());
    case 'priority':
      return PRIORITY_ORDER.indexOf(a.priority) - PRIORITY_ORDER.indexOf(b.priority);
    case 'status':
      return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    case 'reportedBy':
      return a.reportedBy.localeCompare(b.reportedBy);
    case 'reportedOn': {
      const ageA = reportedAt(a);
      const ageB = reportedAt(b);
      return ageA !== null && ageB !== null
        ? ageA - ageB
        : a.reportedOn.localeCompare(b.reportedOn);
    }
    case 'assignee':
      return assigneeA.localeCompare(assigneeB);
  }
  return 0;
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

interface StatTileProps {
  title: string;
  value: number;
  icon: LucideIcon;
  tone: 'blue' | 'rose' | 'amber' | 'green';
}

const StatTile = ({ title, value, icon: Icon, tone }: StatTileProps) => (
  <div className="gh-metric" data-testid={`officer-stat-${title.replace(/\s+/g, '-').toLowerCase()}`}>
    <div>
      <p className="gh-metric-title">{title}</p>
      <p className="gh-metric-value">{value}</p>
    </div>
    <span className={`gh-metric-icon ${tone}`}>
      <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
    </span>
  </div>
);

/**
 * Level 2 workspace: the Campus Action Officer's department queue for their
 * campus, where they assign and accept tickets, move them between In Progress,
 * Pending and Resolved, and keep internal work notes.
 */
export const CampusActionOfficer = () => {
  const can = useCan();
  const navigate = useNavigate();
  const { ticketId } = useParams<{ ticketId: string }>();
  const { toasts, pushToast } = useToasts();
  const progress = useTicketProgress();
  const communications = useTicketCommunications();
  const workNotes = useWorkNotes();
  const [view, setView] = useState<QueueView>('all');
  const [filters, setFilters] = useState<QueueFilters>({
    search: '',
    status: 'all',
    priority: 'all',
    assignee: 'all',
  });
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'id',
    direction: 'asc',
  });

  const queue = useMemo(
    () =>
      CAMPUS_QUEUE_TICKETS.filter(
        (ticket) =>
          ticket.campus === CURRENT_OFFICER.campus &&
          ticket.department === CURRENT_OFFICER.department
      ).map((ticket) => withProgress(ticket, progress)),
    [progress]
  );
  const routing = useMemo(() => routeCampusTickets(queue, TECHNICIANS), [queue]);

  const backToQueue = () => navigate('/officer');

  const assignToMe = (ticket: OfficerTicket) => {
    if (ticket.assigneeId) {
      pushToast('This ticket is already assigned.', 'error');
      return;
    }
    try {
      saveTicketProgress(ticket, {
        assigneeId: CURRENT_OFFICER.id,
        routingReason: `Self-assigned by ${CURRENT_OFFICER.name} from the ${ticket.campus} · ${ticket.department} queue.`,
      });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: 'Ticket assigned',
        message: `${CURRENT_OFFICER.name} assigned this ticket to themselves.`,
      });
      pushToast(`${ticket.id} assigned to you`, 'success');
    } catch (error) {
      pushToast(errorMessage(error, 'Could not assign this ticket.'), 'error');
    }
  };

  const accept = (ticket: OfficerTicket) => {
    try {
      if (ticket.assigneeId !== CURRENT_OFFICER.id || ticket.status !== 'Pending') {
        pushToast('Only tickets assigned to you and awaiting acceptance can be accepted.', 'error');
        return;
      }
      saveTicketProgress(ticket, { status: 'In Progress' });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: 'Ticket accepted',
        message: `${CURRENT_OFFICER.name} accepted this ticket and is working on it.`,
      });
      pushToast(`${ticket.id} accepted`, 'success');
    } catch (error) {
      pushToast(errorMessage(error, 'Could not accept this ticket.'), 'error');
    }
  };

  /** Backend validation errors for the resolution text, else the general message. */
  const resolutionError = (error: unknown) => {
    const apiError = toApiError(error);
    const fieldErrors = apiError.fields?.resolution_summary;
    return Array.isArray(fieldErrors) && fieldErrors.length > 0
      ? fieldErrors.join(' ')
      : apiError.message;
  };

  /** Resolves with an error message to show beside the form, or null on success. */
  const updateStatus = async (
    ticket: OfficerTicket,
    status: RecentTicketStatus,
    message: string
  ): Promise<string | null> => {
    try {
      if (status === 'Resolved') {
        try {
          await resolveTicket(ticket.id, message);
        } catch (error) {
          return resolutionError(error);
        }
      }
      saveTicketProgress(ticket, {
        status,
        resolutionSummary: status === 'Resolved' ? message : undefined,
      });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: status === 'Resolved' ? 'Resolved' : `Status changed to ${status}`,
        message: message || DEFAULT_STATUS_MESSAGE[status],
      });
      pushToast(`${ticket.id} marked ${statusLabel(status)}`, 'success');
      return null;
    } catch (error) {
      return errorMessage(error, 'Could not update the status.');
    }
  };

  const addNote = (ticket: OfficerTicket, body: string): boolean => {
    try {
      addWorkNote({ ticketId: ticket.id, author: CURRENT_OFFICER.name, body });
      pushToast('Internal note added', 'info');
      return true;
    } catch (error) {
      pushToast(errorMessage(error, 'Could not save the work note.'), 'error');
      return false;
    }
  };

  if (ticketId) {
    return (
      <TicketWorkPage
        ticket={queue.find((ticket) => ticket.id === ticketId) ?? null}
        routing={routing.get(ticketId) ?? null}
        officerId={CURRENT_OFFICER.id}
        updates={communications.filter((entry) => entry.ticketId === ticketId)}
        notes={workNotes.filter((note) => note.ticketId === ticketId)}
        toasts={toasts}
        canAccept={can('ticket:self-assign')}
        canUpdateStatus={can('ticket:update-status')}
        canAddNotes={can('ticket:work-notes')}
        onBack={backToQueue}
        onAssignToMe={assignToMe}
        onAccept={accept}
        onUpdate={updateStatus}
        onAddNote={addNote}
      />
    );
  }

  const count = (key: QueueView) => queue.filter(MATCHES[key]).length;
  const visibleQueue = useMemo(() => queue.filter(MATCHES[view]), [queue, view]);
  const rows = useMemo(() => {
    const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
    return visibleQueue
      .filter((ticket) => {
        if (filters.status !== 'all' && ticket.status !== filters.status) return false;
        if (filters.priority !== 'all' && ticket.priority !== filters.priority) return false;
        if (filters.assignee === 'unassigned' && ticket.assigneeId) return false;
        if (
          filters.assignee !== 'all' &&
          filters.assignee !== 'unassigned' &&
          ticket.assigneeId !== filters.assignee
        ) return false;
        const resolver = routing.get(ticket.id)?.resolverName ?? 'Unassigned';
        const searchable = [
          ticket.id,
          ticket.title,
          ticket.description,
          ticket.reportedBy,
          ticket.status,
          ticket.priority,
          resolver,
        ].join(' ').toLowerCase();
        return words.every((word) => searchable.includes(word));
      })
      .sort((a, b) => {
        const comparison = compareTickets(a, b, sort.key, routing);
        return (sort.direction === 'asc' ? comparison : -comparison) || a.id.localeCompare(b.id);
      });
  }, [filters, routing, sort, visibleQueue]);
  const openTicket = (id: string) => navigate(`/officer/tickets/${encodeURIComponent(id)}`);
  const canAccept = can('ticket:self-assign');
  const updateFilter = <K extends keyof QueueFilters>(key: K, value: QueueFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };
  const filtersAreActive =
    filters.search.trim() !== '' ||
    filters.status !== 'all' ||
    filters.priority !== 'all' ||
    filters.assignee !== 'all';
  const setSortKey = (key: SortKey) => {
    setSort((current) => ({
      key,
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
    }));
  };
  const sortHeader = (key: SortKey, label: string) => (
    <th aria-sort={sort.key === key ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button
        type="button"
        className="co-sort"
        data-testid={`queue-sort-${key}`}
        aria-label={`Sort by ${label}`}
        onClick={() => setSortKey(key)}
      >
        {label}
        {sort.key !== key ? (
          <ArrowDownUp size={12} aria-hidden="true" />
        ) : sort.direction === 'asc' ? (
          <ArrowUp size={12} aria-hidden="true" />
        ) : (
          <ArrowDown size={12} aria-hidden="true" />
        )}
      </button>
    </th>
  );

  return (
    <DashboardLayout
      title="Action Queue"
      subtitle={`Campus Action Officer | ${CURRENT_OFFICER.campus} · ${CURRENT_OFFICER.department}`}
    >
      <div className="co-page" />
      <div className="gh-section-head">
        <h2>Your campus department queue</h2>
      </div>

      <div className="gh-metrics">
        <StatTile title="Unassigned" value={count('unassigned')} icon={Inbox} tone="rose" />
        <StatTile
          title="In progress"
          value={queue.filter((t) => t.assigneeId === CURRENT_OFFICER.id && t.status === 'In Progress').length}
          icon={Play}
          tone="blue"
        />
        <StatTile
          title="Pending"
          value={queue.filter((t) => t.assigneeId === CURRENT_OFFICER.id && t.status === 'Pending').length}
          icon={Pause}
          tone="amber"
        />
        <StatTile title="Resolved" value={count('resolved')} icon={CircleCheck} tone="green" />
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Tickets</h2>
          <span className="gh-muted" data-testid="officer-ticket-count">
            {rows.length} of {visibleQueue.length}
          </span>
        </div>

        <div className="co-tabs" role="group" aria-label="Filter the queue">
          {VIEWS.map(({ key, label }) => (
            <button
              type="button"
              key={key}
              className={`gh-btn-outline ${view === key ? 'selected' : ''}`}
              aria-pressed={view === key}
              data-testid={`queue-view-${key}`}
              onClick={() => setView(key)}
            >
              {label} ({count(key)})
            </button>
          ))}
        </div>

        <div className="gh-toolbar co-queue-filters" role="search" aria-label="Filter tickets">
          <div className="gh-toolbar-row">
            <input
              type="search"
              className="gh-toolbar-search"
              data-testid="queue-filter-search"
              aria-label="Search tickets"
              placeholder="Search by ID, title, reporter or assignee"
              value={filters.search}
              onChange={(event) => updateFilter('search', event.currentTarget.value)}
            />
            <label className="gh-sr-only" htmlFor="queue-filter-status">Status</label>
            <select
              id="queue-filter-status"
              className="gh-select"
              data-testid="queue-filter-status"
              value={filters.status}
              onChange={(event) => updateFilter('status', event.currentTarget.value as QueueFilters['status'])}
            >
              <option value="all">All statuses</option>
              {STATUS_ORDER.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
            <label className="gh-sr-only" htmlFor="queue-filter-priority">Priority</label>
            <select
              id="queue-filter-priority"
              className="gh-select"
              data-testid="queue-filter-priority"
              value={filters.priority}
              onChange={(event) => updateFilter('priority', event.currentTarget.value as QueueFilters['priority'])}
            >
              <option value="all">All priorities</option>
              {PRIORITY_ORDER.map((priority) => <option key={priority} value={priority}>{priority}</option>)}
            </select>
            <label className="gh-sr-only" htmlFor="queue-filter-assignee">Assignee</label>
            <select
              id="queue-filter-assignee"
              className="gh-select"
              data-testid="queue-filter-assignee"
              value={filters.assignee}
              onChange={(event) => updateFilter('assignee', event.currentTarget.value)}
            >
              <option value="all">All assignees</option>
              <option value="unassigned">Unassigned</option>
              {TECHNICIANS.map((technician) => (
                <option key={technician.id} value={technician.id}>
                  {technician.id === CURRENT_OFFICER.id ? 'Assigned to me' : technician.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="gh-btn-outline"
              data-testid="queue-filter-clear"
              disabled={!filtersAreActive}
              onClick={() => setFilters({
                search: '',
                status: 'all',
                priority: 'all',
                assignee: 'all',
              })}
            >
              Clear filters
            </button>
          </div>
        </div>

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                {sortHeader('id', 'ID')}
                {sortHeader('title', 'Title')}
                {sortHeader('priority', 'Priority')}
                {sortHeader('status', 'Status')}
                {sortHeader('reportedBy', 'Reported By')}
                {sortHeader('reportedOn', 'Reported On')}
                {sortHeader('assignee', 'Resolver')}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((ticket) => (
                <tr key={ticket.id} data-testid={`officer-row-${ticket.id}`}>
                  <td className="gh-id">{ticket.id}</td>
                  <td>
                    <button
                      type="button"
                      className="gh-ticket-link gh-ticket-link-title"
                      onClick={() => openTicket(ticket.id)}
                    >
                      {ticket.title}
                    </button>
                  </td>
                  <td>
                    <span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                  </td>
                  <td>
                    <span className={statusClass(ticket.status)} data-testid={`officer-status-${ticket.id}`}>
                      {statusLabel(ticket.status)}
                    </span>
                  </td>
                  <td className="gh-reporter">{ticket.reportedBy}</td>
                  <td className="gh-muted">{ticket.reportedOn}</td>
                  <td className="gh-assignee">
                    <strong>{routing.get(ticket.id)?.resolverName ?? 'No eligible resolver'}</strong>
                    <span className="co-routing-state">
                      {routing.get(ticket.id)?.state === 'Suggested' ? 'Suggested' :
                        routing.get(ticket.id)?.state === 'Assigned' ? 'Assigned' : 'Unassigned'}
                    </span>
                    <small className="co-routing-reason">{routing.get(ticket.id)?.reason}</small>
                  </td>
                  <td className="gh-row-actions">
                    {canAccept && !ticket.assigneeId && (
                      <button
                        type="button"
                        className="gh-btn-primary"
                        data-testid={`queue-assign-${ticket.id}`}
                        aria-label={`Assign ticket ${ticket.id} to me`}
                        onClick={() => assignToMe(ticket)}
                      >
                        <UserRoundPlus size={13} aria-hidden="true" /> Assign to me
                      </button>
                    )}
                    {canAccept &&
                      ticket.assigneeId === CURRENT_OFFICER.id &&
                      ticket.status === 'Pending' && (
                        <button
                          type="button"
                          className="gh-btn-primary"
                          data-testid={`queue-accept-${ticket.id}`}
                          aria-label={`Accept ticket ${ticket.id}`}
                          onClick={() => accept(ticket)}
                        >
                          <Hand size={13} aria-hidden="true" /> Accept
                        </button>
                      )}
                    <button
                      type="button"
                      className="gh-btn-outline"
                      data-testid={`queue-open-${ticket.id}`}
                      aria-label={`Open ticket ${ticket.id}`}
                      onClick={() => openTicket(ticket.id)}
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && <p className="gh-empty">No tickets match these filters.</p>}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default CampusActionOfficer;
