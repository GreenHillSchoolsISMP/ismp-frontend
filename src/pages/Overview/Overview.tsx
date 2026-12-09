import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeftRight, ArrowUpRight, Boxes, ClipboardList, Plus, Wrench } from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useOptionalUser } from '../../context/UserContext';
import { useCampuses, useDepartments } from '../../hooks/useCatalogue';
import { fetchOverview, type ActivityPoint, type OverviewAlert } from '../../api/overview';
import { REPORTS_PAGE_ROLES } from '../../utils/roleAccess';
import {
  CHART,
  MIX_COLOURS,
  NEEDED_LABELS,
  donutGradient,
  firstName,
  greeting,
  labelEvery,
  linePoints,
  niceMax,
  plot,
  shortDate,
  shortTime,
} from './overviewFormat';
import '../Bookings/Bookings.css';
import '../Issuance/Issuance.css';
import './Overview.css';

const ALERT_TONE: Record<OverviewAlert['kind'], string> = {
  overdue_return: 'red',
  overdue_work_order: 'amber',
  capacity: 'purple',
};

/** The activity chart: requests received and completed, a point for each day. */
function ActivityChart({ points }: { points: ActivityPoint[] }) {
  const top = niceMax(Math.max(0, ...points.flatMap((point) => [point.received, point.completed])));
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((share) => Math.round(top * share));
  const every = labelEvery(points.length);
  const received = points.reduce((sum, point) => sum + point.received, 0);
  const completed = points.reduce((sum, point) => sum + point.completed, 0);
  return (
    <figure className="ov-chart">
      <svg
        viewBox={`0 0 ${CHART.width} ${CHART.height}`}
        role="img"
        aria-label={`Service requests over the last ${points.length} days: ${received} received and ${completed} completed.`}
      >
        {ticks.map((tick) => {
          const { y } = plot(0, 1, tick, top);
          return (
            <g key={tick}>
              <line x1={CHART.left} x2={CHART.width - CHART.right} y1={y} y2={y} className="ov-chart__grid" />
              <text x={CHART.left - 8} y={y + 4} textAnchor="end" className="ov-chart__tick">
                {tick}
              </text>
            </g>
          );
        })}
        <polyline points={linePoints(points, 'received', top)} className="ov-chart__line ov-chart__line--received" />
        <polyline points={linePoints(points, 'completed', top)} className="ov-chart__line ov-chart__line--completed" />
        {points.map((point, index) => {
          const spot = plot(index, points.length, point.received, top);
          return (
            <g key={point.date}>
              <circle cx={spot.x} cy={spot.y} r="3.5" className="ov-chart__dot">
                <title>{`${point.label}: ${point.received} received, ${point.completed} completed`}</title>
              </circle>
              {index % every === 0 && (
                <text x={spot.x} y={CHART.height - 8} textAnchor="middle" className="ov-chart__tick">
                  {point.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/**
 * The overview: what needs doing, what is out, what is booked and what is late,
 * for one department. The server counts it; this page draws it.
 */
export default function Overview() {
  const navigate = useNavigate();
  const user = useOptionalUser();
  const role = user?.profile.role ?? '';
  const [department, setDepartment] = useState('');
  const [campus, setCampus] = useState('');
  const [days, setDays] = useState<7 | 30>(7);

  // A page opened from a scrolled one keeps that scroll position, and the header
  // is sticky: the first thing to load would be the cards under it. The overview
  // starts at the top instead, with the stat cards below the header.
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, []);

  const filters = useMemo(() => ({ department, campus, days }), [department, campus, days]);
  const query = useQuery({
    queryKey: ['overview', filters],
    queryFn: ({ signal }) => fetchOverview(filters, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;
  const { departments } = useDepartments({ allowFallback: false });
  const { options: campusOptions } = useCampuses({ allowFallback: false });

  const cards = data?.cards;
  const loading = query.isLoading;
  const canSeeReports = REPORTS_PAGE_ROLES.includes(role);
  const number = (value: number | undefined) => (loading || value === undefined ? '…' : value);

  return (
    <main className="admin-main-content admin-sla-page op-page ov-page">
      <PageHeader
        title={`${greeting()}, ${firstName(user?.profile.fullName)}`}
      />

      <div className="op-filters ov-actions">
        {data?.scope.can_pick_department && (
          <select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            aria-label="Department"
          >
            <option value="">All departments</option>
            {departments.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        )}
        {data?.scope.can_pick_campus && (
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
            <option value="">All campuses</option>
            {campusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        )}
        <span className="op-spacer" />
        {canSeeReports && (
          <Link className="bk-btn" to="/facilities-reports">
            View reports <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
        )}
        <button type="button" className="bk-btn bk-btn--primary" onClick={() => navigate('/work-orders')}>
          <Plus size={15} aria-hidden="true" /> Create work order
        </button>
      </div>

      {query.isError && !data && (
        <p className="bk-error" role="alert">
          We couldn&apos;t load the overview.{' '}
          <button type="button" className="bk-link" onClick={() => query.refetch()}>
            Try again
          </button>
        </p>
      )}

      <section aria-label="Summary">
        <StatGrid className="op-summary">
          <StatCard
          label="Awaiting action"
          value={number(cards?.awaiting.count)}
          subtitle={`${cards?.awaiting.soon ?? 0} needed within 2 days`}
          icon={ClipboardList}
          tone="amber"
          testId="ov-stat-awaiting"
          onClick={() => navigate('/officer/service-requests')}
        />
        <StatCard
          label="Open work orders"
          value={number(cards?.work_orders.open)}
          subtitle={`${cards?.work_orders.due_by_tomorrow ?? 0} due by tomorrow · ${cards?.work_orders.overdue ?? 0} overdue`}
          icon={Wrench}
          tone="blue"
          testId="ov-stat-orders"
          onClick={() => navigate('/work-orders')}
        />
        <StatCard
          label="Resource utilisation"
          value={loading ? '…' : cards?.utilisation.percent == null ? '—' : `${cards.utilisation.percent}%`}
          subtitle={
            cards && cards.utilisation.total > 0
              ? `${cards.utilisation.allocated} of ${cards.utilisation.total} units in use`
              : 'No resources registered yet'
          }
          icon={Boxes}
          tone="purple"
          testId="ov-stat-utilisation"
          onClick={() => navigate('/resources')}
        />
        <StatCard
          label="Items due for return"
          value={number(cards?.returns.due)}
          subtitle={`${cards?.returns.overdue ?? 0} overdue · ${cards?.returns.due_today ?? 0} due today`}
          icon={ArrowLeftRight}
          tone="green"
          testId="ov-stat-returns"
          onClick={() => navigate('/issuance')}
        />
        </StatGrid>
      </section>

      <div className="ov-columns">
        <div className="ov-column">
          <section className="op-card" aria-label="Service request activity">
            <header className="ov-head">
              <div>
                <h2>Service request activity</h2>
                <p className="bk-muted">Requests received and completed · Last {days} days</p>
              </div>
              <select
                value={days}
                onChange={(event) => setDays(Number(event.target.value) as 7 | 30)}
                aria-label="Activity period"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
              </select>
            </header>
            <p className="ov-legend">
              <span>
                <i className="ov-dot ov-dot--received" /> Requests received
              </span>
              <span>
                <i className="ov-dot ov-dot--completed" /> Requests completed
              </span>
            </p>
            {data ? <ActivityChart points={data.activity.points} /> : <p className="bk-muted">Loading the chart…</p>}
          </section>

          <section className="op-card" aria-label="Requests requiring attention">
            <header className="ov-head">
              <div>
                <h2>Requests requiring attention</h2>
                <p className="bk-muted">Waiting for a decision, the soonest needed first</p>
              </div>
              <Link to="/officer/service-requests" className="ov-more">
                View all requests <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            </header>
            {data && data.attention.length === 0 ? (
              <p className="op-empty">No requests are waiting for a decision.</p>
            ) : (
              <div className="op-scroll">
                <table className="op-table">
                  <thead>
                    <tr>
                      <th>Request</th>
                      <th>Requester</th>
                      <th>Required service</th>
                      <th>Needed by</th>
                      <th>Stage</th>
                      <th>
                        <span className="bk-sr">Open</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.attention ?? []).map((row) => (
                      <tr key={row.ticket_number} data-testid={`attention-${row.ticket_number}`}>
                        <td>
                          <Link to={`/officer/tickets/${encodeURIComponent(row.ticket_number)}`}>
                            <strong>{row.ticket_number}</strong>
                          </Link>
                          <small>
                            {shortDate(row.created_at)}, {shortTime(row.created_at)}
                          </small>
                        </td>
                        <td>
                          {row.requested_by || 'Not provided'}
                          {row.requester_department && <small>{row.requester_department}</small>}
                        </td>
                        <td>
                          {row.title}
                          <small>{[row.category, row.campus].filter(Boolean).join(' · ')}</small>
                        </td>
                        <td>
                          {row.needed === 'none' ? (
                            <small>No date given</small>
                          ) : (
                            <>
                              {shortDate(row.required_by)}
                              <span className={`op-pill ov-needed ov-needed--${row.needed}`}>
                                {NEEDED_LABELS[row.needed]}
                              </span>
                            </>
                          )}
                        </td>
                        <td>
                          <span className="op-pill op-pill--reserved">Pending</span>
                        </td>
                        <td>
                          <Link
                            className="ov-review"
                            to={`/officer/tickets/${encodeURIComponent(row.ticket_number)}`}
                          >
                            Review <ArrowUpRight size={12} aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                    {!data && (
                      <tr>
                        <td colSpan={6} className="bk-muted">
                          Loading requests…
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <aside className="ov-column">
          <section className="op-card" aria-label="Request mix">
            <header className="ov-head">
              <div>
                <h2>Request mix</h2>
                <p className="bk-muted">This month · by service category</p>
              </div>
              <Link to="/officer/service-requests" className="ov-more">
                Details
              </Link>
            </header>
            <div className="ov-mix">
              <div
                className="ov-donut"
                style={{ background: donutGradient(data?.mix.items ?? []) }}
                role="img"
                aria-label={`${data?.mix.total ?? 0} requests this month`}
              >
                <span>
                  <strong data-testid="mix-total">{data?.mix.total ?? 0}</strong>
                  <small>Requests</small>
                </span>
              </div>
              {data && data.mix.items.length === 0 ? (
                <p className="bk-muted">No service requests this month yet.</p>
              ) : (
                <ul className="ov-legend-list">
                  {(data?.mix.items ?? []).map((item, index) => (
                    <li key={item.label}>
                      <i style={{ backgroundColor: MIX_COLOURS[index % MIX_COLOURS.length] }} />
                      <span>{item.label}</span>
                      <strong>{item.percent}%</strong>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="op-card" aria-label="Upcoming bookings">
            <header className="ov-head">
              <div>
                <h2>Upcoming bookings</h2>
                <p className="bk-muted">Next 5 reservations</p>
              </div>
              <Link to="/bookings" className="ov-more">
                Calendar <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            </header>
            {data && data.bookings.length === 0 ? (
              <p className="op-empty">No upcoming bookings.</p>
            ) : (
              <ul className="ov-bookings">
                {(data?.bookings ?? []).map((booking) => {
                  const start = new Date(booking.starts_at);
                  return (
                    <li key={booking.id} data-testid={`booking-${booking.id}`}>
                      <span className="ov-date">
                        <strong>{String(start.getDate()).padStart(2, '0')}</strong>
                        <small>{start.toLocaleDateString([], { month: 'short' }).toUpperCase()}</small>
                      </span>
                      <span>
                        <strong>
                          {booking.title} · {booking.resource}
                        </strong>
                        <small>
                          {booking.campus} · {shortTime(booking.starts_at)}
                          {booking.ends_at ? `–${shortTime(booking.ends_at)}` : ''}
                        </small>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="op-card" aria-label="Operational alerts">
            <header className="ov-head">
              <h2>Operational alerts</h2>
              {data && data.alerts.length > 0 && (
                <span className="op-pill op-pill--overdue">
                  <AlertTriangle size={11} aria-hidden="true" /> {data.alerts.length}{' '}
                  {data.alerts.length === 1 ? 'alert' : 'alerts'}
                </span>
              )}
            </header>
            {data && data.alerts.length === 0 ? (
              <p className="op-empty">Nothing needs attention right now.</p>
            ) : (
              <ul className="ov-alerts">
                {(data?.alerts ?? []).map((alert) => (
                  <li key={`${alert.kind}-${alert.label}-${alert.detail}`}>
                    <i className={`ov-alert-dot ov-alert-dot--${ALERT_TONE[alert.kind]}`} />
                    <Link to={alert.link}>
                      <strong>{alert.label}</strong>
                      <small>{alert.detail}</small>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
