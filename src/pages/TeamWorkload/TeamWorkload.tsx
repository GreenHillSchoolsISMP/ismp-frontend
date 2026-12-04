import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  AlarmClock,
  ArrowDown,
  ArrowUp,
  CheckCheck,
  ChevronsUpDown,
  Download,
  Hourglass,
  Inbox,
  RefreshCw,
  Search,
  Users,
  UserX,
  X,
} from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import {
  fetchTeamWorkload,
  type KindCounts,
  type MetricKey,
  type WorkloadFilters,
  type WorkloadOfficer,
  type WorkloadPeriod,
} from '../../api/teamWorkload';
import { OfficerTicketsPanel } from './OfficerTicketsPanel';
import { MetricTicketsList } from './MetricTicketsList';
import {
  PERIOD_LABELS,
  breakdown,
  buildCsv,
  downloadText,
  formatHours,
  loadLevel,
  pick,
  sortOfficers,
  type KindView,
  type SortDirection,
  type SortKey,
} from './workloadFormat';
import './TeamWorkload.css';

const VIEWS: { value: KindView; label: string }[] = [
  { value: 'all', label: 'Incidents and requests' },
  { value: 'incidents', label: 'Incidents only' },
  { value: 'service_requests', label: 'Service requests only' },
];

const OFFICER_PREVIEW_LIMIT = 5;

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'name', label: 'Officer', numeric: false },
  { key: 'open', label: 'Open', numeric: true },
  { key: 'awaiting', label: 'Waiting to be accepted', numeric: true },
  { key: 'overdue', label: 'Overdue', numeric: true },
  { key: 'completed', label: 'Completed', numeric: true },
  { key: 'time', label: 'Average time to resolve', numeric: true },
];

/** A summary card that can be selected: the five that open into tickets. */
type CardKey = MetricKey;

/** The table column each card narrows and sorts the officers by. */
const CARD_COLUMN: Partial<Record<CardKey, SortKey>> = {
  open: 'open',
  awaiting: 'awaiting',
  overdue: 'overdue',
  completed: 'completed',
};

/** A number, with its incident and request shares underneath when both are shown. */
function Figure({ counts, view, tone }: { counts: KindCounts; view: KindView; tone?: 'danger' | 'warn' }) {
  const total = pick(counts, view);
  return (
    <span className="tw-figure">
      <strong className={tone && total > 0 ? `tw-figure__n is-${tone}` : 'tw-figure__n'}>{total}</strong>
      {view === 'all' && <small>{breakdown(counts)}</small>}
    </span>
  );
}

/**
 * Team workload: every Campus Action Officer and what is on their desk.
 *
 * Read-only. An administrator sees every campus and department; a department
 * head sees their own department on every campus. The server decides that, and
 * this page only filters what it is given. Incidents and service requests are
 * counted apart throughout.
 */
export const TeamWorkload: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isAllOfficersPage = location.pathname === '/team-workload/officers';
  const user = useOptionalUser();
  const backPath = dashboardPathForRole(user?.profile.role ?? '');

  const [period, setPeriod] = useState<WorkloadPeriod>('30');
  const [campus, setCampus] = useState('');
  const [department, setDepartment] = useState('');
  const [available, setAvailable] = useState<WorkloadFilters['available']>('');
  const [searchText, setSearchText] = useState('');
  const [search, setSearch] = useState('');
  const [view, setView] = useState<KindView>('all');
  const [sort, setSort] = useState<{ key: SortKey; direction: SortDirection }>({
    key: 'open',
    direction: 'desc',
  });
  const [selected, setSelected] = useState<WorkloadOfficer | null>(null);
  const [card, setCard] = useState<CardKey | null>(null);

  // The search waits for a pause in typing, so each key is not a request.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchText.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchText]);

  const filters = useMemo<WorkloadFilters>(
    () => ({ period, campus, department, available, search }),
    [period, campus, department, available, search]
  );

  const query = useQuery({
    queryKey: ['team-workload', filters],
    queryFn: ({ signal }) => fetchTeamWorkload(filters, signal),
    // The numbers move as officers work, so they are refreshed in the background.
    refetchInterval: 60_000,
    placeholderData: keepPreviousData,
  });
  const data = query.data;

  const { options: campusOptions } = useCampuses({ allowFallback: false });
  const { departments } = useDepartments({ allowFallback: false });

  const headDepartment = data?.scope.department_id != null ? data.scope.department : null;
  const cardColumn = card ? CARD_COLUMN[card] : undefined;
  const rows = useMemo(() => {
    const officers = data?.officers ?? [];
    // A selected card keeps only the officers who have something behind it.
    const kept = cardColumn
      ? officers.filter((officer) => {
          const counts =
            cardColumn === 'open'
              ? officer.open
              : cardColumn === 'awaiting'
                ? officer.awaiting_acceptance
                : cardColumn === 'overdue'
                  ? officer.overdue
                  : officer.completed;
          return pick(counts, view) > 0;
        })
      : officers;
    return sortOfficers(kept, sort.key, sort.direction, view);
  }, [data, sort, view, cardColumn]);
  const visibleRows = isAllOfficersPage ? rows : rows.slice(0, OFFICER_PREVIEW_LIMIT);
  const busiest = useMemo(
    () => Math.max(0, ...(data?.officers ?? []).map((officer) => officer.open.total)),
    [data]
  );

  const changeSort = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'name' ? 'asc' : 'desc' }
    );

  const chooseCard = (key: CardKey) => {
    if (card === key) {
      setCard(null);
      return;
    }
    setCard(key);
    const column = CARD_COLUMN[key];
    if (column) setSort({ key: column, direction: 'desc' });
  };

  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`team-workload-${stamp}.csv`, buildCsv(visibleRows, PERIOD_LABELS[period]));
  };

  const summary = data?.summary;
  const figure = (counts: KindCounts | undefined) => (counts ? pick(counts, view) : 0);
  const split = (counts: KindCounts | undefined) =>
    counts && view === 'all' ? breakdown(counts) : undefined;

  const cardTitles: Record<CardKey, string> = {
    open: 'Open tickets',
    awaiting: 'Waiting to be accepted',
    overdue: 'Overdue tickets',
    unassigned: 'Tickets not assigned to anyone yet',
    completed: `Completed tickets · ${PERIOD_LABELS[period]}`,
  };

  const openOfficerById = (id: number) => {
    const officer = data?.officers.find((item) => item.id === id);
    if (officer) setSelected(officer);
  };

  return (
    <main className="admin-main-content admin-sla-page tw-page">
      <PageBanner
        title={isAllOfficersPage ? "All officers' workload" : 'Team workload'}
        subtitle={
          isAllOfficersPage
            ? 'All officers in your scope and their current and completed workload.'
            : headDepartment
              ? `The officers of ${headDepartment}, on every campus, and what is on their desks.`
              : 'Every campus action officer, on every campus and department, and what is on their desks.'
        }
      />

      <PageBackButton
        label={isAllOfficersPage ? 'Back to team workload' : 'Back'}
        onClick={() => navigate(isAllOfficersPage ? '/team-workload' : backPath)}
      />

      {summary && (
        <section aria-label="Summary">
          <StatGrid className="tw-cards">
          <StatCard
            label="Officers"
            value={summary.officers}
            subtitle={
              `${summary.available} available` +
              (summary.at_cap > 0 ? ` · ${summary.at_cap} at their limit` : '')
            }
            icon={Users}
            tone="blue"
            testId="tw-stat-officers"
          />
          <StatCard
            label="Open tickets"
            value={figure(summary.open)}
            subtitle={split(summary.open)}
            icon={Inbox}
            tone="blue"
            onClick={() => chooseCard('open')}
            selected={card === 'open'}
            testId="tw-stat-open"
          />
          <StatCard
            label="Waiting to be accepted"
            value={figure(summary.awaiting_acceptance)}
            subtitle={split(summary.awaiting_acceptance)}
            icon={Hourglass}
            tone="amber"
            onClick={() => chooseCard('awaiting')}
            selected={card === 'awaiting'}
            testId="tw-stat-awaiting"
          />
          <StatCard
            label="Overdue"
            value={figure(summary.overdue)}
            subtitle={split(summary.overdue)}
            icon={AlarmClock}
            tone="rose"
            onClick={() => chooseCard('overdue')}
            selected={card === 'overdue'}
            testId="tw-stat-overdue"
          />
          <StatCard
            label="Not assigned yet"
            value={figure(summary.unassigned)}
            subtitle={split(summary.unassigned)}
            icon={UserX}
            tone="slate"
            onClick={() => chooseCard('unassigned')}
            selected={card === 'unassigned'}
            testId="tw-stat-unassigned"
          />
          <StatCard
            label="Completed"
            value={figure(summary.completed)}
            subtitle={[PERIOD_LABELS[period], split(summary.completed)].filter(Boolean).join(' · ')}
            icon={CheckCheck}
            tone="green"
            onClick={() => chooseCard('completed')}
            selected={card === 'completed'}
            testId="tw-stat-completed"
          />
        </StatGrid>
        </section>
      )}

      <section className="tw-toolbar" aria-label="Filters">
        <label className="tw-search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={searchText}
            placeholder="Search an officer by name or email"
            aria-label="Search officers"
            onChange={(event) => setSearchText(event.target.value)}
          />
        </label>

        <label className="tw-field">
          <span>Campus</span>
          <select value={campus} onChange={(event) => setCampus(event.target.value)}>
            <option value="">All campuses</option>
            {campusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        {headDepartment === null && (
          <label className="tw-field">
            <span>Department</span>
            <select value={department} onChange={(event) => setDepartment(event.target.value)}>
              <option value="">All departments</option>
              {departments.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="tw-field">
          <span>Availability</span>
          <select
            value={available}
            onChange={(event) => setAvailable(event.target.value as WorkloadFilters['available'])}
          >
            <option value="">Everyone</option>
            <option value="true">Available</option>
            <option value="false">Unavailable</option>
          </select>
        </label>

        <label className="tw-field">
          <span>Tickets shown</span>
          <select value={view} onChange={(event) => setView(event.target.value as KindView)}>
            {VIEWS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>

        <label className="tw-field">
          <span>Completed in</span>
          <select value={period} onChange={(event) => setPeriod(event.target.value as WorkloadPeriod)}>
            {(Object.keys(PERIOD_LABELS) as WorkloadPeriod[]).map((value) => (
              <option key={value} value={value}>
                {PERIOD_LABELS[value]}
              </option>
            ))}
          </select>
        </label>

        <div className="tw-toolbar__actions">
          <button
            type="button"
            className="tw-btn"
            onClick={() => query.refetch()}
            disabled={query.isFetching}
          >
            <RefreshCw size={15} aria-hidden="true" className={query.isFetching ? 'is-spinning' : ''} />
            Refresh
          </button>
          <button type="button" className="tw-btn" onClick={exportCsv} disabled={visibleRows.length === 0}>
            <Download size={15} aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </section>

      {data && (
        <p className="tw-updated" role="status">
          Updated {new Date(data.generated_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          {query.isFetching ? ' · refreshing…' : ''}
        </p>
      )}

      {query.isLoading ? (
        <p className="tw-muted" role="status">
          Loading team workload…
        </p>
      ) : query.isError && !data ? (
        <p className="tw-error" role="alert">
          We couldn&apos;t load the team workload.{' '}
          <button type="button" className="tw-link-btn" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <>
          {card && (
            <div className="tw-selection" role="status">
              <span>
                Showing: <strong>{cardTitles[card]}</strong>
                {cardColumn ? ' — officers with none are hidden' : ''}
              </span>
              <button type="button" className="tw-link-btn" onClick={() => setCard(null)}>
                <X size={13} aria-hidden="true" /> Clear
              </button>
            </div>
          )}

          {rows.length === 0 ? (
            <p className="tw-muted">No officers match these filters.</p>
          ) : (
            <>
              <div className="tw-officer-list-head">
                <p className="tw-muted">
                  {isAllOfficersPage
                    ? `Showing all ${rows.length} ${rows.length === 1 ? 'officer' : 'officers'}`
                    : `Showing ${visibleRows.length} of ${rows.length} ${rows.length === 1 ? 'officer' : 'officers'}`}
                </p>
                {!isAllOfficersPage && rows.length > OFFICER_PREVIEW_LIMIT && (
                  <button
                    type="button"
                    className="tw-btn"
                    onClick={() => navigate('/team-workload/officers')}
                  >
                    View all officers
                  </button>
                )}
              </div>
              <div className="tw-table-wrap">
                <table className="tw-table" aria-label="Officers and their tickets">
                  <thead>
                    <tr>
                      {COLUMNS.map((column) => {
                        const active = sort.key === column.key;
                        return (
                          <th
                            key={column.key}
                            scope="col"
                            className={column.numeric ? 'is-numeric' : ''}
                            aria-sort={active ? (sort.direction === 'asc' ? 'ascending' : 'descending') : 'none'}
                          >
                            <button
                              type="button"
                              className="tw-sort"
                              aria-label={`Sort by ${column.label}`}
                              onClick={() => changeSort(column.key)}
                            >
                              {column.label}
                              {active ? (
                                sort.direction === 'asc' ? (
                                  <ArrowUp size={13} aria-hidden="true" />
                                ) : (
                                  <ArrowDown size={13} aria-hidden="true" />
                                )
                              ) : (
                                <ChevronsUpDown size={13} aria-hidden="true" />
                              )}
                            </button>
                          </th>
                        );
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((officer) => {
                      const open = officer.open.total;
                      const level = loadLevel(open, officer.ticket_cap);
                      const width =
                        officer.ticket_cap !== null
                          ? Math.min(100, (open / officer.ticket_cap) * 100)
                          : busiest > 0
                            ? (open / busiest) * 100
                            : 0;
                      return (
                        <tr key={officer.id}>
                          <th scope="row" className="tw-officer">
                            <button
                              type="button"
                              className="tw-officer__name"
                              aria-label={`View the tickets of ${officer.name}`}
                              onClick={() => setSelected(officer)}
                            >
                              {officer.name}
                            </button>
                            <span className="tw-officer__where">
                              {[officer.campus, officer.department].filter(Boolean).join(' · ') || 'No campus set'}
                            </span>
                            <span className="tw-officer__badges">
                              <span className={`tw-tag ${officer.is_available ? 'tw-tag--ok' : 'tw-tag--muted'}`}>
                                {officer.is_available ? 'Available' : 'Unavailable'}
                              </span>
                              {officer.at_cap && <span className="tw-tag tw-tag--warn">At their limit</span>}
                            </span>
                          </th>
                          <td className="is-numeric">
                            <Figure counts={officer.open} view={view} />
                            <span
                              className={`tw-bar is-${level}`}
                              role="img"
                              aria-label={
                                officer.ticket_cap !== null
                                  ? `${open} of ${officer.ticket_cap} tickets`
                                  : `${open} open tickets`
                              }
                            >
                              <i style={{ width: `${width}%` }} />
                            </span>
                            {officer.ticket_cap !== null && (
                              <small className="tw-cap">Limit {officer.ticket_cap}</small>
                            )}
                          </td>
                          <td className="is-numeric">
                            <Figure counts={officer.awaiting_acceptance} view={view} tone="warn" />
                          </td>
                          <td className="is-numeric">
                            <Figure counts={officer.overdue} view={view} tone="danger" />
                          </td>
                          <td className="is-numeric">
                            <Figure counts={officer.completed} view={view} />
                          </td>
                          <td className="is-numeric">
                            <strong className="tw-figure__n">
                              {formatHours(
                                view === 'all'
                                  ? officer.avg_resolution_hours.overall
                                  : officer.avg_resolution_hours[view]
                              )}
                            </strong>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {card && (
            <MetricTicketsList
              metric={card}
              title={cardTitles[card]}
              view={view}
              filters={filters}
              onOpenOfficer={openOfficerById}
            />
          )}

          <p className="tw-note">
            Open means not yet resolved or closed. Overdue means the ticket&apos;s SLA clock is running and
            its deadline has passed. The times are information about workload, not a ranking of people.
          </p>
        </>
      )}

      {selected && (
        <OfficerTicketsPanel
          officer={selected}
          period={period}
          view={view}
          onClose={() => setSelected(null)}
        />
      )}
    </main>
  );
};

export default TeamWorkload;
