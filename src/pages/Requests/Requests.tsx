import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Clock3,
  Inbox,
  RefreshCw,
  TriangleAlert,
  Wrench,
} from 'lucide-react';
import type {
  Ticket,
  TicketCounts,
  TicketKind,
  TicketPriority,
  TicketQuery,
  TicketStatus,
} from './requestTypes';
import { useRequests } from './useRequests';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';import { EmptyState } from './components/EmptyState';
import { ErrorState } from './components/ErrorState';
import { Pagination } from './components/Pagination';
import { StatCard } from './components/StatCard';
import { TableSkeleton } from './components/TableSkeleton';
import { TicketPreview } from './components/TicketPreview';
import { TicketTable } from './components/TicketTable';
import './RequestsShared.css';
import './Requests.css';

type KindFilter = 'all' | TicketKind;
type StatusFilter = 'all' | TicketStatus;
type PriorityFilter = 'all' | TicketPriority;

const PAGE_SIZE = 10;

/** The overview shows only this many of each kind; "View all" shows the rest. */
const PREVIEW_COUNT = 4;

/** How many tickets the overview reads at once (the backend's own limit). */
const OVERVIEW_WINDOW = 100;

/** On phones the list is trimmed to this many cards until "View all" is used. */
const PHONE_PREVIEW_COUNT = 3;

const KIND_TABS: { key: KindFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'incident', label: 'Incidents' },
  { key: 'service', label: 'Service requests' },
];

const STATUS_OPTIONS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'All statuses' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'pending-approval', label: 'Pending approval' },
  { key: 'approved', label: 'Approved' },
  { key: 'in-progress', label: 'In progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'closed', label: 'Closed' },
  { key: 'rejected', label: 'Rejected' },
];

const PRIORITY_OPTIONS: { key: PriorityFilter; label: string }[] = [
  { key: 'all', label: 'All priorities' },
  { key: 'P1', label: 'P1 · Critical' },
  { key: 'P2', label: 'P2 · High' },
  { key: 'P3', label: 'P3 · Medium' },
  { key: 'P4', label: 'P4 · Low' },
];

const NO_COUNTS: TicketCounts = {
  all: 0,
  awaiting: 0,
  inProgress: 0,
  completed: 0,
  rejected: 0,
  needsAction: 0,
};

/**
 * My Requests — the reporter's view of every incident and service request
 * they have submitted, with the latest status and any outstanding action.
 */
export function RequestsPage() {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const startKind = (routeLocation.state as { kind?: string } | null)?.kind;
  const [kind, setKind] = useState<KindFilter>(
    KIND_TABS.some((tab) => tab.key === startKind) ? (startKind as KindFilter) : 'all'
  );
    // My tickets only ever shows the signed-in person's own submissions.
  const scope = 'mine' as const;
  const showingAll = false;
  const [status, setStatus] = useState<StatusFilter>('all');
  const [priority, setPriority] = useState<PriorityFilter>('all');
  const [onlyAction, setOnlyAction] = useState(false);
  const [page, setPage] = useState(1);

  // Phones start with a short list so the page needs far less scrolling.
  const isPhone = useMediaQuery('(max-width: 720px)');
  const [showAllTickets, setShowAllTickets] = useState(false);

  const query = useMemo<TicketQuery>(
    () => ({
      kind,
      scope,
      status,
      priority,
      search: '',
      needsAction: onlyAction,
      page,
      pageSize: PAGE_SIZE,
    }),
    [kind, scope, status, priority, onlyAction, page]
  );

  // With no filter chosen, the page is a short overview: the newest few
  // incidents and the newest few service requests, each with "View all".
  const overview =
    kind === 'all' && status === 'all' && priority === 'all' && !onlyAction;

  // The overview reads everything in one go (up to the backend's window), so
  // the cards and both short lists come from the same answer.
  const listQuery = useMemo<TicketQuery>(
    () => (overview ? { ...query, pageSize: OVERVIEW_WINDOW, page: 1 } : query),
    [overview, query]
  );
  const { data, loading, isInitialLoading, error, lastUpdatedAt, retry } =
    useRequests(listQuery);

  const counts = data?.counts ?? NO_COUNTS;
  const items = data?.items ?? [];
  const shareOf = (value: number) => (counts.all > 0 ? value / counts.all : 0);

  const incidentsAll = useMemo(
    () => items.filter((ticket) => ticket.kind === 'incident'),
    [items]
  );
  const servicesAll = useMemo(
    () => items.filter((ticket) => ticket.kind === 'service'),
    [items]
  );

  // A collapsed phone list should not stay collapsed-but-stale when the
  // results change, and it should not trim a long read mid-scroll either.
  useEffect(() => {
    setShowAllTickets(false);
  }, [kind, status, priority, onlyAction, page]);

  const collapsed = isPhone && !showAllTickets;
  const visibleItems = collapsed
    ? items.slice(0, PHONE_PREVIEW_COUNT)
    : items;
  const hiddenCount = items.length - visibleItems.length;

  const hasActiveFilters =
    kind !== 'all' || status !== 'all' || priority !== 'all' || onlyAction;

  const clearFilters = useCallback(() => {
    setKind('all');
    setStatus('all');
    setPriority('all');
    setOnlyAction(false);
    setPage(1);
  }, []);

  const focusStatus = useCallback((next: StatusFilter) => {
    setKind('all');
    setStatus(next);
    setPriority('all');
    setOnlyAction(false);
    setPage(1);
  }, []);

  const reviewActions = useCallback(() => {
    setKind('all');
    setStatus('all');
    setPriority('all');
    setOnlyAction(true);
    setPage(1);
  }, []);

  const handleRefresh = useCallback(() => {
    retry();
  }, [retry]);

  // Opening a request replaces the list with its own page, so start at the top.
  const openTicket = useCallback(
    (ticket: Ticket) => {
      navigate(`/requests/${encodeURIComponent(ticket.id)}`, {
        state: { ticket },
      });
      try {
        window.scrollTo({ top: 0 });
      } catch {
        // jsdom and some embedded browsers do not implement scrolling.
      }
    },
    [navigate]
  );

  const lastUpdatedLabel = lastUpdatedAt
    ? lastUpdatedAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';

  return (
    <div className="page-shell requests-page">
      <AppHeader />

      <div className="page-head">
        <div>
          <div className="page-head__title-row">
          <h1>{showingAll ? 'All tickets' : 'My tickets'}</h1>
          </div>
            <p>
            {showingAll
                ? 'Every incident and service request submitted across the school, newest first.'
                : 'Review incidents you reported and service requests you submitted.'}
            </p>
          </div>

          <div className="page-head__meta">
            <span>
              {loading && data ? 'Updating…' : `Last updated ${lastUpdatedLabel}`}
            </span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleRefresh}
              disabled={loading}
            >
              <RefreshCw
                size={14}
                className={loading ? 'is-spinning' : undefined}
                aria-hidden="true"
              />
              {loading ? 'Refreshing…' : 'Refresh status'}
            </button>
          </div>
        </div>

        <section className="stats" aria-label="Request summary">
          <StatCard
            label="All requests"
            value={counts.all}
            hint="Incidents and service requests"
            tone="blue"
            active={!hasActiveFilters}
            onClick={clearFilters}
            icon={<ClipboardList size={20} strokeWidth={1.9} />}
          />
          <StatCard
            label="Open"
            value={counts.awaiting}
            hint="Submitted, not yet picked up"
            tone="amber"
            share={shareOf(counts.awaiting)}
            active={status === 'submitted'}
            onClick={() => focusStatus('submitted')}
            icon={<Inbox size={20} strokeWidth={1.9} />}
          />
          <StatCard
            label="In progress"
            value={counts.inProgress}
            hint="Being worked on"
            tone="purple"
            share={shareOf(counts.inProgress)}
            active={status === 'in-progress'}
            onClick={() => focusStatus('in-progress')}
            icon={<Clock3 size={20} strokeWidth={1.9} />}
          />
          <StatCard
            label="Completed"
            value={counts.completed}
            hint="Work finished, awaiting closure"
            tone="green"
            share={shareOf(counts.completed)}
            active={status === 'completed'}
            onClick={() => focusStatus('completed')}
            icon={<CheckCircle2 size={20} strokeWidth={1.9} />}
          />
          <StatCard
            label="Rejected"
            value={counts.rejected}
            hint="Declined or closed without action"
            tone="red"
            share={shareOf(counts.rejected)}
            active={status === 'rejected'}
            onClick={() => focusStatus('rejected')}
            icon={<Ban size={20} strokeWidth={1.9} />}
          />
        </section>

        {counts.needsAction > 0 && !onlyAction && (
          <div className="action-banner" role="status">
            <AlertCircle size={19} aria-hidden="true" />
            <div className="action-banner__text">
              <strong>
                {counts.needsAction} request
                {counts.needsAction === 1 ? '' : 's'} need
                {counts.needsAction === 1 ? 's' : ''} your attention
              </strong>
              <span>
                Provide the missing information so the team can continue.
              </span>
            </div>
            <button
              type="button"
              className="btn btn-banner"
              onClick={reviewActions}
            >
              Review requests
            </button>
          </div>
        )}

        <section className="panel" aria-labelledby="requests-heading">
          <div className="panel__head">
            <div>
              <h2 id="requests-heading">
              {showingAll ? 'All incidents & service requests' : 'Reported incidents & service requests'}
              </h2>
              <p>
                Newest first · {counts.all} request
                {counts.all === 1 ? '' : 's'} on this account
              </p>
            </div>
          </div>

          <div className="toolbar">
            <div
              className="tabs"
              role="tablist"
              aria-label="Filter by request type"
            >
              {KIND_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={kind === tab.key}
                  className={`tab${kind === tab.key ? ' is-active' : ''}`}
                  onClick={() => {
                    setKind(tab.key);
                    setPage(1);
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="toolbar__filters">
              <label className="select-wrap">
                <span className="sr-only">Filter by status</span>
                <select
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value as StatusFilter);
                    setPage(1);
                  }}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="select-wrap">
                <span className="sr-only">Filter by priority</span>
                <select
                  value={priority}
                  onChange={(event) => {
                    setPriority(event.target.value as PriorityFilter);
                    setPage(1);
                  }}
                >
                  {PRIORITY_OPTIONS.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                className={`chip-toggle${onlyAction ? ' is-active' : ''}`}
                aria-pressed={onlyAction}
                onClick={() => {
                  setOnlyAction((value) => !value);
                  setPage(1);
                }}
              >
                <AlertCircle size={14} aria-hidden="true" />
                Needs action
                <span className="chip-toggle__count">
                  {counts.needsAction}
                </span>
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="link-button"
                  onClick={clearFilters}
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>

          {overview && error && !data ? (
            <ErrorState error={error} onRetry={retry} />
          ) : overview && data && counts.all === 0 ? (
            <EmptyState variant="account" />
          ) : overview ? (
            <div className="overview">
              <TicketPreview
                title="Incidents"
                tone="incident"
                icon={<TriangleAlert size={18} strokeWidth={1.9} />}
                tickets={incidentsAll.slice(0, PREVIEW_COUNT)}
                total={incidentsAll.length}
                loading={isInitialLoading}
                error={error}
                onRetry={retry}
                onSelect={openTicket}
                onViewAll={() => {
                  setKind('incident');
                  setPage(1);
                }}
                emptyText="You have not reported any incidents yet."
              />
              <TicketPreview
                title="Service requests"
                tone="service"
                icon={<Wrench size={18} strokeWidth={1.9} />}
                tickets={servicesAll.slice(0, PREVIEW_COUNT)}
                total={servicesAll.length}
                loading={isInitialLoading}
                error={error}
                onRetry={retry}
                onSelect={openTicket}
                onViewAll={() => {
                  setKind('service');
                  setPage(1);
                }}
                emptyText="You have not requested any services yet."
              />
            </div>
          ) : isInitialLoading ? (
            <TableSkeleton rows={6} />
          ) : error && !data ? (
            <ErrorState error={error} onRetry={retry} />
          ) : items.length === 0 ? (
            <EmptyState
              variant={hasActiveFilters ? 'filtered' : 'account'}
              action={
                hasActiveFilters ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                ) : undefined
              }
            />
          ) : (
            <>
              {Boolean(error) && (
                <ErrorState
                  error={error}
                  onRetry={retry}
                  compact
                  title="Showing the last results we loaded"
                />
              )}
              <TicketTable tickets={visibleItems} onSelect={openTicket} />

              {isPhone && hiddenCount > 0 && (
                <div className="ticket-more">
                  <p className="ticket-more__summary">
                    Showing {visibleItems.length} of {items.length} requests on
                    this page
                  </p>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm ticket-more__toggle"
                    aria-expanded={false}
                    onClick={() => setShowAllTickets(true)}
                  >
                    View all {items.length} requests
                    <ChevronDown size={15} aria-hidden="true" />
                  </button>
                </div>
              )}

              {isPhone && showAllTickets && items.length > PHONE_PREVIEW_COUNT && (
                <div className="ticket-more ticket-more--expanded">
                  <button
                    type="button"
                    className="link-button ticket-more__toggle"
                    aria-expanded
                    onClick={() => setShowAllTickets(false)}
                  >
                    <ChevronUp size={15} aria-hidden="true" />
                    Show fewer requests
                  </button>
                </div>
              )}

              <Pagination
                page={data?.page ?? page}
                totalPages={data?.totalPages ?? 1}
                total={data?.total ?? 0}
                pageSize={data?.pageSize ?? PAGE_SIZE}
                onPageChange={setPage}
                disabled={loading}
                hideSummary={collapsed && hiddenCount > 0}
              />
            </>
          )}

          <footer className="panel__foot">
            <span>
              {loading && !data
                ? 'Loading your requests…'
                : `${counts.all} request${counts.all === 1 ? '' : 's'} in total`}
            </span>
            <span>You are viewing all reports on this account.</span>
          </footer>
        </section>

      <BottomNav />
    </div>
  );
}

export default RequestsPage;
