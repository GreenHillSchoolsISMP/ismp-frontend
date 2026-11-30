import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, ChevronsUpDown, Download, RefreshCw, Search } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import {
  fetchTeamWorkload,
  type KindCounts,
  type WorkloadFilters,
  type WorkloadOfficer,
  type WorkloadPeriod,
} from '../../api/teamWorkload';
import { OfficerTicketsPanel } from './OfficerTicketsPanel';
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

const COLUMNS: { key: SortKey; label: string; numeric: boolean }[] = [
  { key: 'name', label: 'Officer', numeric: false },
  { key: 'open', label: 'Open', numeric: true },
  { key: 'awaiting', label: 'Waiting to be accepted', numeric: true },
  { key: 'overdue', label: 'Overdue', numeric: true },
  { key: 'completed', label: 'Completed', numeric: true },
  { key: 'time', label: 'Average time to resolve', numeric: true },
];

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
  const rows = useMemo(
    () => sortOfficers(data?.officers ?? [], sort.key, sort.direction, view),
    [data, sort, view]
  );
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

  const exportCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText(`team-workload-${stamp}.csv`, buildCsv(rows, PERIOD_LABELS[period]));
  };

  const summary = data?.summary;
  const cards: { key: string; label: string; counts?: KindCounts; value?: number; note?: string; tone?: 'danger' | 'warn' }[] =
    summary
      ? [
          {
            key: 'officers',
            label: 'Officers',
            value: summary.officers,
            note:
              `${summary.available} available` +
              (summary.at_cap > 0 ? ` · ${summary.at_cap} at their limit` : ''),
          },
          { key: 'open', label: 'Open tickets', counts: summary.open },
          { key: 'awaiting', label: 'Waiting to be accepted', counts: summary.awaiting_acceptance },
          { key: 'overdue', label: 'Overdue', counts: summary.overdue, tone: 'danger' },
          { key: 'unassigned', label: 'Not assigned yet', counts: summary.unassigned, tone: 'warn' },
          { key: 'completed', label: `Completed · ${PERIOD_LABELS[period]}`, counts: summary.completed },
        ]
      : [];

  return (
    <main className="admin-main-content admin-sla-page tw-page">
      <PageBanner
        title="Team workload"
        subtitle={
          headDepartment
            ? `The officers of ${headDepartment}, on every campus, and what is on their desks.`
            : 'Every campus action officer, on every campus and department, and what is on their desks.'
        }
      />

      <PageBackButton onClick={() => navigate(backPath)} />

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
          <button type="button" className="tw-btn" onClick={exportCsv} disabled={rows.length === 0}>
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
          <ul className="tw-cards" aria-label="Summary">
            {cards.map((card) => (
              <li key={card.key} className={`tw-card${card.tone && (card.counts?.total ?? 0) > 0 ? ` is-${card.tone}` : ''}`}>
                <span className="tw-card__label">{card.label}</span>
                <strong className="tw-card__n">
                  {card.counts ? pick(card.counts, view) : card.value}
                </strong>
                <small>
                  {card.counts ? (view === 'all' ? breakdown(card.counts) : ' ') : card.note}
                </small>
              </li>
            ))}
          </ul>

          {rows.length === 0 ? (
            <p className="tw-muted">No officers match these filters.</p>
          ) : (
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
                  {rows.map((officer) => {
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
