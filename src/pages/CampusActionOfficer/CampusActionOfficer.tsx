import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowDownUp,
  ArrowUp,
  CheckCheck,
  CircleCheck,
  Clock,
  Hand,
  Inbox,
  Pause,
  Play,
  UserRoundPlus,
} from 'lucide-react';
import './campusActionOfficer.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { CertificateReadyBanner } from '../../components/CertificateReadyBanner';
import { AwaitingCertificatesSection } from '../../components/AwaitingCertificatesCard';
import { ApiNotice } from '../../components/ApiNotice';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { TicketKindBadge } from '../../components/TicketKindBadge/TicketKindBadge';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { useCan, useUser } from '../../context/UserContext';
import { isSsoEnabled } from '../../api/sso';
import {
  acceptTicket,
  applyRequestLifecycle,
  claimTicket,
  updateOfficerTicketStatus,
  type RequestLifecycleAction,
  type ReturnCondition,
  type TicketKind,
} from '../../api/officer';
import { toApiError } from '../../api/client';
import type { Priority, RecentTicketStatus } from '../../types';
import type { TicketRoutingSummary } from '../../utils/ticketRouting';
import type { OfficerQueueRow } from './officerQueue';
import { formatAnswer, officerRouting, stockLine, toOfficerQueueRow, withAssignment, withStatusResult } from './officerQueue';
import { RequestActions } from './RequestActions';
import { RequestStageBadge } from './RequestStageBadge';
import type { ApprovalOffer } from './ReviewWizard';
import { backendStatusFor, statusClass, statusLabel, type OfficerStatus } from './officerStatus';
import { TicketWorkPage } from './TicketWorkPage';
import { useOfficerQueue } from './useOfficerQueue';
import { useTicketNotes } from './useTicketNotes';
import { rowOpen } from '../../utils/rowOpen';

type QueueView = 'all' | 'unassigned' | 'mine' | 'resolved' | 'closed' | 'declined';

const VIEWS: { key: QueueView; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'mine', label: 'My Tickets' },
  { key: 'resolved', label: 'Resolved' },
  { key: 'closed', label: 'Completed' },
  { key: 'declined', label: 'Declined' },
];

/** A closed ticket is done: the requester confirmed it or it auto-closed. */
const MATCHES: Record<QueueView, (ticket: OfficerQueueRow, mine: boolean) => boolean> = {
  all: () => true,
  unassigned: (ticket) => !ticket.assigneeId,
  mine: (ticket, mine) => mine && !ticket.closed && ticket.status !== 'Resolved',
  resolved: (ticket) => ticket.awaitingConfirmation,
  // A declined request is closed too, but it was not completed.
  closed: (ticket) => ticket.closed && ticket.lifecycle !== 'declined',
  declined: (ticket) => ticket.lifecycle === 'declined',
};

/**
 * Incidents and service requests are two separate queues. Each has its own
 * address, so Back and a shared link land on the right one.
 */
const KIND_SIDES: { kind: TicketKind; path: string; label: string; blurb: string }[] = [
  {
    kind: 'incident',
    path: '/officer/incidents',
    label: 'Incidents',
    blurb: 'Something is broken, unsafe or has stopped working. Each one has a priority and a clock.',
  },
  {
    kind: 'service',
    path: '/officer/service-requests',
    label: 'Service requests',
    blurb: 'Someone is asking for something to be provided, set up or borrowed.',
  },
];

/** The most answers a request shows in the list; the rest are on its page. */
const DETAILS_IN_LIST = 3;

type SortKey =
  | 'id'
  | 'title'
  | 'priority'
  | 'requiredBy'
  | 'status'
  | 'reportedBy'
  | 'reportedOn'
  | 'assignee';
type SortDirection = 'asc' | 'desc';
type QueueFilters = {
  search: string;
  status: 'all' | RecentTicketStatus;
  priority: 'all' | Priority;
  assignee: 'all' | string;
};

const PRIORITY_ORDER: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUS_ORDER: RecentTicketStatus[] = ['Reopened', 'Pending', 'In Progress', 'Resolved', 'Closed'];

function compareTickets(
  a: OfficerQueueRow,
  b: OfficerQueueRow,
  key: SortKey,
  routing: Map<string, TicketRoutingSummary>
): number {
  const assigneeA = routing.get(a.id)?.resolverName || 'Unassigned';
  const assigneeB = routing.get(b.id)?.resolverName || 'Unassigned';
  switch (key) {
    case 'id':
      return a.id.localeCompare(b.id);
    case 'title':
      return a.title.trim().localeCompare(b.title.trim());
    case 'priority':
      return PRIORITY_ORDER.indexOf(a.priority ?? 'Low') - PRIORITY_ORDER.indexOf(b.priority ?? 'Low');
    case 'requiredBy': {
      // A request with no date goes last whichever way the column is sorted.
      const neededA = a.requiredBy ? Date.parse(a.requiredBy) : Number.POSITIVE_INFINITY;
      const neededB = b.requiredBy ? Date.parse(b.requiredBy) : Number.POSITIVE_INFINITY;
      if (neededA === neededB) return 0;
      return neededA < neededB ? -1 : 1;
    }
    case 'status':
      return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
    case 'reportedBy':
      return a.reportedBy.localeCompare(b.reportedBy);
    case 'reportedOn': {
      const createdAtA = Date.parse(a.createdAt);
      const createdAtB = Date.parse(b.createdAt);
      return Number.isNaN(createdAtA) || Number.isNaN(createdAtB)
        ? a.reportedOn.localeCompare(b.reportedOn)
        : createdAtA - createdAtB;
    }
    case 'assignee':
      return assigneeA.localeCompare(assigneeB);
  }
  return 0;
}

/** Backend field errors first, then the message of the failure. */
function failureMessage(error: unknown, fields: string[] = []): string {
  const apiError = toApiError(error);
  for (const field of fields) {
    const errors = apiError.fields?.[field];
    if (Array.isArray(errors) && errors.length > 0) return errors.join(' ');
  }
  return apiError.message;
}

/**
 * Level 2 workspace: the Campus Action Officer's department queue for their
 * campus, where they assign and accept tickets, move them between In Progress,
 * Pending and Resolved, and keep internal work notes. Every row and every
 * action comes from the ticket API, so nothing here is invented on the client.
 */
export const CampusActionOfficer = ({ kind = 'incident' }: { kind?: TicketKind }) => {
  const can = useCan();
  const navigate = useNavigate();
  const location = useLocation();
  const { ticketId } = useParams<{ ticketId: string }>();
  const { toasts, pushToast } = useToasts();
  const { profile, dto } = useUser();
  const [view, setView] = useState<QueueView>('all');
  const [busyTicketId, setBusyTicketId] = useState<string>();
  /** The ticket resolved a moment ago, waiting for the officer's signature. */
  const [certificateReadyFor, setCertificateReadyFor] = useState<string | null>(null);
  const [filters, setFilters] = useState<QueueFilters>({
    search: '',
    status: 'all',
    priority: 'all',
    assignee: 'all',
  });
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'reportedOn',
    direction: 'desc',
  });

  // Each side starts clean: a priority filter means nothing for a request.
  useEffect(() => {
    setView('all');
    setFilters({ search: '', status: 'all', priority: 'all', assignee: 'all' });
    setSort({ key: 'reportedOn', direction: 'desc' });
  }, [kind]);

  const ssoEnabled = isSsoEnabled();
  /** The backend scopes a queue by the campus and department of the account. */
  const scopeIsSet =
    profile.role === 'Administrator' ||
    profile.role === 'Department Head' ||
    Boolean(profile.campus && profile.department);
  const queue = useOfficerQueue(ssoEnabled && scopeIsSet);
  const ticketNotes = useTicketNotes(ticketId);

  const myId = dto ? String(dto.id) : undefined;
  /** Falls back to the account name when the profile payload is unavailable. */
  const isMine = (ticket: OfficerQueueRow) =>
    myId
      ? ticket.assigneeId === myId
      : Boolean(ticket.assigneeName && ticket.assigneeName === profile.fullName);

  const routing = useMemo(
    () => new Map(queue.rows.map((row) => [row.id, officerRouting(row)])),
    [queue.rows]
  );

  /** Back to the page the ticket was opened from, else the campus queue. */
  const openedFrom = (location.state as { from?: string } | null)?.from;
  const sidePath = (side: TicketKind) =>
    KIND_SIDES.find((item) => item.kind === side)?.path ?? '/officer';
  const backToQueue = () =>
    navigate(
      openedFrom ??
        sidePath(queue.rows.find((row) => row.id === ticketId)?.kind ?? kind)
    );

  const claim = async (ticket: OfficerQueueRow) => {
    setBusyTicketId(ticket.id);
    try {
      queue.applyRow(withAssignment(ticket, await claimTicket(ticket.id)));
      pushToast(`${ticket.id} assigned to you`, 'success');
    } catch (error) {
      pushToast(failureMessage(error), 'error');
    } finally {
      setBusyTicketId(undefined);
    }
  };

  const accept = async (ticket: OfficerQueueRow) => {
    setBusyTicketId(ticket.id);
    try {
      queue.applyRow(withAssignment(ticket, await acceptTicket(ticket.id)));
      pushToast(`${ticket.id} accepted`, 'success');
    } catch (error) {
      pushToast(failureMessage(error), 'error');
    } finally {
      setBusyTicketId(undefined);
    }
  };

  /** Resolves with an error message to show beside the form, or null on success. */
  const updateStatus = async (
    ticket: OfficerQueueRow,
    status: OfficerStatus,
    message: string
  ): Promise<string | null> => {
    setBusyTicketId(ticket.id);
    try {
      const answer = await updateOfficerTicketStatus(ticket.id, {
        status: backendStatusFor(status),
        resolutionSummary: status === 'Resolved' ? message : undefined,
        holdReason: status === 'Pending' ? message : undefined,
      });
      queue.applyRow(withStatusResult(ticket, answer));
      pushToast(`${ticket.id} marked ${statusLabel(status)}`, 'success');
      // Resolving a ticket is what makes its completion certificate, so bring
      // the signing button to the officer instead of leaving it to be found.
      if (status === 'Resolved') setCertificateReadyFor(ticket.id);
      return null;
    } catch (error) {
      return failureMessage(error, ['resolution_summary', 'hold_reason']);
    } finally {
      setBusyTicketId(undefined);
    }
  };

  /**
   * Approve, decline, provide or complete a service request. Resolves with a
   * message to show beside the form, or null on success.
   */
  const stepRequest = async (
    ticket: OfficerQueueRow,
    action: RequestLifecycleAction,
    text: string,
    extra?: ApprovalOffer & { condition?: ReturnCondition }
  ): Promise<string | null> => {
    setBusyTicketId(ticket.id);
    try {
      const answer = await applyRequestLifecycle(ticket.id, {
        action,
        ...(action === 'decline' || action === 'forward_procurement' ? { reason: text } : {}),
        ...(action === 'complete' ? { summary: text } : {}),
        ...(extra ?? {}),
      });
      const row = toOfficerQueueRow(answer);
      queue.applyRow(action === 'complete' ? { ...row, resolutionSummary: text } : row);
      const done = {
        approve: 'approved',
        decline: 'declined',
        provide: 'marked as provided',
        complete: 'completed',
        forward_procurement: 'sent to procurement and closed',
      }[action];
      pushToast(`${ticket.id} ${done}`, 'success');
      // Completing a request resolves it, and providing it hands the work over:
      // both are the moments the server makes the completion certificate.
      if (action === 'complete' || action === 'provide') {
        setCertificateReadyFor(ticket.id);
      }
      return null;
    } catch (error) {
      return failureMessage(error, ['reason', 'summary']);
    } finally {
      setBusyTicketId(undefined);
    }
  };

  /**
   * Who may approve, decline, provide or complete a request: the officer who
   * holds it, or a supervisor, department head or administrator on any request
   * once somebody has accepted it. The server decides; this only hides buttons.
   */
  const canStepRequest = (ticket: OfficerQueueRow) =>
    ['Campus Action Officer', 'Department Supervisor', 'Department Head', 'Administrator'].includes(
      profile.role
    ) &&
    Boolean(ticket.assigneeId) &&
    Boolean(ticket.acceptedAt) &&
    (isMine(ticket) || profile.role !== 'Campus Action Officer');

  const addNote = async (_ticket: OfficerQueueRow, body: string): Promise<boolean> => {
    const saved = await ticketNotes.add(body);
    pushToast(
      saved ? 'Internal note added' : 'Could not save the work note.',
      saved ? 'info' : 'error'
    );
    return saved;
  };

  const notices = (() => {
    if (!scopeIsSet) {
      return (
        <ApiNotice
          title="Your campus and department are missing"
          message="Ask your administrator to set your campus and department"
          testId="officer-missing-scope"
        />
      );
    }
    if (!ssoEnabled) {
      return (
        <ApiNotice
          title="Sign-in required"
          message="The action queue is read from the ticket service, which needs a signed-in session. Ask your administrator to turn on single sign-on for ISMP."
          testId="officer-sign-in-required"
        />
      );
    }
    const failure = queue.failure;
    if (!failure) return null;
    if (failure.status === 401) {
      return (
        <ApiNotice
          title="Sign-in required"
          message="Your session is missing or has expired. Sign in again to load the queue."
          onRetry={queue.reload}
          testId="officer-sign-in-required"
        />
      );
    }
    if (failure.status === 403) {
      return (
        <ApiNotice
          title="No access to this queue"
          message={failure.message}
          onRetry={queue.reload}
          testId="officer-no-access"
        />
      );
    }
    return (
      <ApiNotice
        title="Could not load the queue"
        message={failure.message}
        onRetry={queue.reload}
        testId="officer-load-error"
      />
    );
  })();

  if (notices) {
    return (
      <DashboardLayout title="Action queue">
        <div className="co-page" />
        {notices}
        <ToastStack toasts={toasts} />
      </DashboardLayout>
    );
  }

  if (queue.loading) {
    return (
      <DashboardLayout title="Action queue">
        <div className="co-page" />
        <p className="gh-empty" data-testid="officer-queue-loading">
          Loading your queue...
        </p>
      </DashboardLayout>
    );
  }

  const rows = queue.rows;

  if (ticketId) {
    const ticket = rows.find((row) => row.id === ticketId) ?? null;
    return (
      <TicketWorkPage
        ticket={ticket}
        routing={ticket ? routing.get(ticket.id) ?? null : null}
        heldByMe={ticket ? isMine(ticket) : false}
        awaitingAcceptance={
          ticket ? isMine(ticket) && Boolean(ticket.assigneeId) && !ticket.acceptedAt : false
        }
        notes={ticketNotes.notes}
        notesLoading={ticketNotes.loading}
        notesError={ticketNotes.error}
        toasts={toasts}
        canAccept={can('ticket:self-assign')}
        canUpdateStatus={can('ticket:update-status')}
        supervisorView={can('ticket:reassign')}
        canAddNotes={can('ticket:work-notes')}
        onBack={backToQueue}
        onAssignToMe={claim}
        onAccept={accept}
        onUpdate={updateStatus}
        onStep={stepRequest}
        stepping={busyTicketId === ticketId}
        canStep={ticket ? canStepRequest(ticket) : false}
        onAddNote={addNote}
        certificateReady={Boolean(ticket) && certificateReadyFor === ticket?.id}
        onDismissCertificate={() => setCertificateReadyFor(null)}
      />
    );
  }

  /** This page shows one kind at a time; the other kind has its own page. */
  const sideRows = rows.filter((row) => row.kind === kind);
  const isService = kind === 'service';
  const side = KIND_SIDES.find((item) => item.kind === kind) ?? KIND_SIDES[0];
  const stillOpen = (side: TicketKind) =>
    rows.filter((row) => row.kind === side && !row.closed).length;

  const count = (key: QueueView) =>
    sideRows.filter((ticket) => MATCHES[key](ticket, isMine(ticket))).length;
  const visibleQueue = sideRows.filter((ticket) => MATCHES[view](ticket, isMine(ticket)));
  const words = filters.search.toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = visibleQueue
    .filter((ticket) => {
      if (filters.status !== 'all' && ticket.status !== filters.status) return false;
      if (filters.priority !== 'all' && ticket.priority !== filters.priority) return false;
      if (filters.assignee === 'unassigned' && ticket.assigneeId) return false;
      if (
        filters.assignee !== 'all' &&
        filters.assignee !== 'unassigned' &&
        ticket.assigneeId !== filters.assignee
      ) return false;
      const resolver = routing.get(ticket.id)?.resolverName || 'Unassigned';
      const searchable = [
        ticket.id,
        ticket.title,
        ticket.reportedBy,
        ticket.status,
        ticket.priority,
        resolver,
        ...ticket.details.map((detail) => `${detail.label} ${detail.value}`),
      ].join(' ').toLowerCase();
      return words.every((word) => searchable.includes(word));
    })
    .sort((a, b) => {
      const comparison = compareTickets(a, b, sort.key, routing);
      return (sort.direction === 'asc' ? comparison : -comparison) || a.id.localeCompare(b.id);
    });

  /** Only the resolvers the queue actually mentions can be filtered on. */
  const assignees = [
    ...new Map(
      sideRows
        .filter((ticket) => Boolean(ticket.assigneeId))
        .map((ticket) => [
          ticket.assigneeId as string,
          isMine(ticket) ? 'Assigned to me' : ticket.assigneeName || (ticket.assigneeId as string),
        ])
    ).entries(),
  ];

  const openTicket = (id: string) =>
    navigate(`/officer/tickets/${encodeURIComponent(id)}`, { state: { from: side.path } });
  const canAccept = can('ticket:self-assign');
  const updateFilter = <K extends keyof QueueFilters>(key: K, value: QueueFilters[K]) => {
    setFilters((current) => ({ ...current, [key]: value }));
  };
  /**
   * A stat card shows one bucket of the queue, so it also clears the status
   * filter: the number on the card is then exactly what the list shows.
   */
  const selectCard = (next: QueueView, status: QueueFilters['status'] = 'all') => {
    setView(next);
    updateFilter('status', status);
  };
  const cardSelected = (next: QueueView, status: QueueFilters['status'] = 'all') =>
    view === next && filters.status === status;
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
    <DashboardLayout title="Action queue">
      <div className="co-page" />
      <AwaitingCertificatesSection />
      {certificateReadyFor && (
        <CertificateReadyBanner
          ticketNumber={certificateReadyFor}
          onDismiss={() => setCertificateReadyFor(null)}
        />
      )}
      <div className="gh-section-head">
        <h2>
          {profile.role === 'Administrator'
            ? 'Every campus and department'
            : 'Your campus department queue'}
        </h2>
      </div>

      <nav className="co-kinds" aria-label="Kind of ticket">
        {KIND_SIDES.map((item) => (
          <Link
            key={item.kind}
            to={item.path}
            className={`co-kind co-kind--${item.kind}${item.kind === kind ? ' is-active' : ''}`}
            aria-current={item.kind === kind ? 'page' : undefined}
            data-testid={`officer-kind-${item.kind}`}
          >
            <TicketKindBadge kind={item.kind} long />
            <span className="co-kind__label">{item.label}</span>
            <span className="co-kind__count" aria-label={`${stillOpen(item.kind)} open`}>
              {stillOpen(item.kind)}
            </span>
          </Link>
        ))}
      </nav>
      <p className="co-kind-blurb" data-testid="officer-kind-blurb">
        {side.blurb}
      </p>

      <StatGrid className="co-metrics">
        <StatCard
          label="UNASSIGNED"
          value={count('unassigned')}
          icon={Inbox}
          tone="rose"
          onClick={() => selectCard('unassigned')}
          selected={cardSelected('unassigned')}
          testId="officer-stat-unassigned"
        />
        <StatCard
          label="IN PROGRESS"
          value={sideRows.filter((row) => isMine(row) && row.status === 'In Progress').length}
          icon={Play}
          tone="blue"
          onClick={() => selectCard('mine', 'In Progress')}
          selected={cardSelected('mine', 'In Progress')}
          testId="officer-stat-in-progress"
        />
        <StatCard
          label="PENDING"
          value={sideRows.filter((row) => isMine(row) && row.status === 'Pending').length}
          icon={Pause}
          tone="amber"
          onClick={() => selectCard('mine', 'Pending')}
          selected={cardSelected('mine', 'Pending')}
          testId="officer-stat-pending"
        />
        <StatCard
          label="RESOLVED"
          value={count('resolved')}
          icon={CircleCheck}
          tone="green"
          onClick={() => selectCard('resolved')}
          selected={cardSelected('resolved')}
          testId="officer-stat-resolved"
        />
        <StatCard
          label="COMPLETED"
          value={count('closed')}
          icon={CheckCheck}
          tone="purple"
          onClick={() => selectCard('closed')}
          selected={cardSelected('closed')}
          testId="officer-stat-completed"
        />
      </StatGrid>

      <div className={`gh-card co-side co-side--${kind}`}>
        <div className="gh-table-head">
          <h2>{side.label}</h2>
          <span className="gh-muted" data-testid="officer-ticket-count">
            {queue.reloading ? 'Refreshing... ' : ''}
            {filtered.length} of {visibleQueue.length}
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
              placeholder={
                isService
                  ? 'Search by ID, title, answers, requester or assignee'
                  : 'Search by ID, title, reporter or assignee'
              }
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
            {!isService && (
              <>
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
              </>
            )}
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
              {assignees.map(([id, name]) => (
                <option key={id} value={id}>{name}</option>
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
                {sortHeader('title', isService ? 'Request' : 'Title')}
                {isService ? <th>Answers</th> : sortHeader('priority', 'Priority')}
                {isService && sortHeader('requiredBy', 'Needed by')}
                {sortHeader('status', 'Status')}
                {sortHeader('reportedBy', isService ? 'Requested By' : 'Reported By')}
                {sortHeader('reportedOn', isService ? 'Requested On' : 'Reported On')}
                {sortHeader('assignee', 'Resolver')}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((ticket) => {
                const rowRouting = routing.get(ticket.id);
                const busy = busyTicketId === ticket.id;
                return (
                  <tr
                    key={ticket.id}
                    className={`co-row co-row--${ticket.kind}`}
                    data-testid={`officer-row-${ticket.id}`}
                    {...rowOpen(() => openTicket(ticket.id))}
                  >
                    <td className="gh-id">
                      <button type="button" className="gh-ticket-link" onClick={() => openTicket(ticket.id)}>
                        {ticket.id}
                      </button>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="gh-ticket-link gh-ticket-link-title"
                        onClick={() => openTicket(ticket.id)}
                      >
                        {ticket.title}
                      </button>
                      {isService && ticket.subcategory && (
                        <small className="co-row__service">{ticket.subcategory}</small>
                      )}
                      {isService && ticket.allocation && (
                        <small
                          className={`co-row__stock${ticket.allocation.over_capacity ? ' is-over' : ''}`}
                          data-testid={`officer-stock-${ticket.id}`}
                        >
                          {stockLine(ticket.allocation)}
                        </small>
                      )}
                    </td>
                    {isService ? (
                      <>
                        <td className="co-answers" data-testid={`officer-answers-${ticket.id}`}>
                          {ticket.details.length === 0 ? (
                            <span className="gh-muted">No answers</span>
                          ) : (
                            <dl>
                              {ticket.details.slice(0, DETAILS_IN_LIST).map((detail) => (
                                <div key={detail.key}>
                                  <dt>{detail.label}</dt>
                                  <dd>{formatAnswer(detail)}</dd>
                                </div>
                              ))}
                              {ticket.details.length > DETAILS_IN_LIST && (
                                <div className="co-answers__more">
                                  +{ticket.details.length - DETAILS_IN_LIST} more on the request
                                </div>
                              )}
                            </dl>
                          )}
                        </td>
                        <td className="co-needed" data-testid={`officer-needed-${ticket.id}`}>
                          {ticket.requiredBy ? (
                            new Date(ticket.requiredBy).toLocaleDateString(undefined, {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          ) : (
                            <span className="gh-muted">No date</span>
                          )}
                        </td>
                      </>
                    ) : (
                      <td>
                        {ticket.priority ? (
                          <span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                        ) : (
                          <span className="gh-muted">—</span>
                        )}
                      </td>
                    )}
                    <td>
                      {/* A request shows its delivery stage; an incident shows its status. */}
                      {ticket.kind === 'service' && ticket.lifecycle ? (
                        <span
                          className="gh-status-stack"
                          data-testid={`officer-status-${ticket.id}`}
                        >
                          <RequestStageBadge stage={ticket.lifecycle} />
                          {ticket.awaitingConfirmation && (
                            <span className="gh-status resolved gh-status--awaiting">
                              <Clock size={12} aria-hidden="true" />
                              Awaiting confirmation
                            </span>
                          )}
                        </span>
                      ) : ticket.awaitingConfirmation ? (
                        <span
                          className="gh-status-stack"
                          role="group"
                          aria-label="Resolved, awaiting confirmation"
                          data-testid={`officer-status-${ticket.id}`}
                        >
                          <span className="gh-status resolved">Resolved</span>{' '}
                          <span className="gh-status resolved gh-status--awaiting">
                            <Clock size={12} aria-hidden="true" />
                            Awaiting confirmation
                          </span>
                        </span>
                      ) : (
                        <span className={statusClass(ticket.status)} data-testid={`officer-status-${ticket.id}`}>
                          {statusLabel(ticket.status, ticket.closed)}
                        </span>
                      )}
                    </td>
                    <td className="gh-reporter">{ticket.reportedBy}</td>
                    <td className="gh-muted">{ticket.reportedOn}</td>
                    <td className="gh-assignee">
                      <strong>{rowRouting?.resolverName || 'No eligible resolver'}</strong>
                      <span className="co-routing-state">{rowRouting?.state ?? 'Unassigned'}</span>
                      <small className="co-routing-reason">{rowRouting?.reason}</small>
                    </td>
                    <td className="gh-row-actions">
                      {canAccept && !ticket.assigneeId && (ticket.status !== 'Reopened' || can('ticket:reassign')) && (
                        <button
                          type="button"
                          className="gh-btn-primary"
                          data-testid={`queue-assign-${ticket.id}`}
                          aria-label={`Self assign ticket ${ticket.id}`}
                          disabled={busy}
                          onClick={() => claim(ticket)}
                        >
                          <UserRoundPlus size={13} aria-hidden="true" /> {busy ? 'Assigning...' : 'Self assign'}
                        </button>
                      )}
                      {canAccept && isMine(ticket) && Boolean(ticket.assigneeId) && !ticket.acceptedAt && (
                        <button
                          type="button"
                          className="gh-btn-primary"
                          data-testid={`queue-accept-${ticket.id}`}
                          aria-label={`Accept ticket ${ticket.id}`}
                          disabled={busy}
                          onClick={() => accept(ticket)}
                        >
                          <Hand size={13} aria-hidden="true" /> {busy ? 'Accepting...' : 'Accept'}
                        </button>
                      )}
                      {isService && (
                        <RequestActions
                          ticket={ticket}
                          compact
                          busy={busy}
                          enabled={canStepRequest(ticket)}
                          onAct={(action, text, extra) => stepRequest(ticket, action, text, extra)}
                        />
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
                );
              })}
            </tbody>
          </table>
        </div>

        {filtered.length === 0 && (
          <p className="gh-empty">
            {sideRows.length === 0
              ? `There are no ${side.label.toLowerCase()} in this queue yet.`
              : `No ${side.label.toLowerCase()} match these filters.`}
          </p>
        )}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default CampusActionOfficer;
