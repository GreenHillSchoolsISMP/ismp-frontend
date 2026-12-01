import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  Bell,
  Check,
  ClipboardList,
  Clock3,
  PackageCheck,
  Plus,
  Wrench,
} from 'lucide-react';
import { NavMenuButton } from '../../components/NavMenuButton';
import { UserChip } from '../../components/UserChip';
import { useOptionalUser } from '../../context/UserContext';
import { fetchOfficerQueue } from '../../api/officer';
import { fetchWorkOrders } from '../../api/workOrders';
import { fetchResources } from '../../api/resources';
import { fetchIssuance } from '../../api/issuance';
import { fetchCalendar } from '../../api/bookings';
import type { OfficerQueueItemDto } from '../../api/officer';
import './FacilitiesOverview.css';

const DAY_MS = 24 * 60 * 60 * 1000;

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shortDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date not set'
    : new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(date);
}

function shortTime(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date);
}

function ticketNeedsAttention(ticket: OfficerQueueItemDto): boolean {
  return ticket.state === 'OPEN' && (!ticket.picked_up || ticket.suggested_for_me);
}

export default function FacilitiesOverview() {
  const user = useOptionalUser();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [campus, setCampus] = useState('');
  const today = useMemo(() => new Date(), []);
  const range = useMemo(() => ({
    from: new Date(today.getFullYear(), today.getMonth(), today.getDate()).toISOString(),
    to: new Date(today.getFullYear(), today.getMonth(), today.getDate() + 8).toISOString(),
  }), [today]);

  const queue = useQuery({
    queryKey: ['facilities-overview', 'queue'],
    queryFn: ({ signal }) => fetchOfficerQueue({ page: 1, pageSize: 100 }, signal),
    refetchInterval: 60_000,
  });
  const workOrders = useQuery({
    queryKey: ['facilities-overview', 'work-orders'],
    queryFn: ({ signal }) => fetchWorkOrders({}, signal),
    refetchInterval: 60_000,
  });
  const resources = useQuery({
    queryKey: ['facilities-overview', 'resources'],
    queryFn: ({ signal }) => fetchResources({}, signal),
    refetchInterval: 60_000,
  });
  const issuance = useQuery({
    queryKey: ['facilities-overview', 'issuance'],
    queryFn: ({ signal }) => fetchIssuance({}, signal),
    refetchInterval: 60_000,
  });
  const bookings = useQuery({
    queryKey: ['facilities-overview', 'bookings', range],
    queryFn: ({ signal }) => fetchCalendar(range, signal),
    refetchInterval: 60_000,
  });

  const serviceRequests = useMemo(
    () => (queue.data?.results ?? []).filter((ticket) => ticket.kind === 'service'),
    [queue.data]
  );
  const campusNames = useMemo(
    () => [...new Set([
      ...(queue.data?.results ?? []).map((ticket) => ticket.campus),
      ...(workOrders.data?.results ?? []).map((order) => order.campus),
      ...(bookings.data?.bookings ?? []).map((booking) => booking.campus),
    ].filter(Boolean))].sort(),
    [bookings.data, queue.data, workOrders.data]
  );
  const filteredRequests = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();
    return serviceRequests.filter((ticket) => {
      if (campus && ticket.campus !== campus) return false;
      if (!term) return true;
      return [ticket.ticket_number, ticket.title, ticket.category, ticket.reported_by]
        .some((value) => value.toLocaleLowerCase().includes(term));
    });
  }, [campus, search, serviceRequests]);
  const monthlyRequests = useMemo(
    () => serviceRequests.filter((ticket) => {
      const created = new Date(ticket.created_at);
      return created.getFullYear() === today.getFullYear() && created.getMonth() === today.getMonth();
    }),
    [serviceRequests, today]
  );

  const activity = useMemo(() => {
    const points = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getTime() - (6 - index) * DAY_MS);
      return { key: dayKey(date), label: new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(date), received: 0, completed: 0 };
    });
    const byDay = new Map(points.map((point) => [point.key, point]));
    for (const ticket of serviceRequests) {
      const point = byDay.get(dayKey(new Date(ticket.created_at)));
      if (!point) continue;
      point.received += 1;
      if (ticket.state === 'RESOLVED' || ticket.state === 'CLOSED' || ticket.lifecycle === 'completed') {
        point.completed += 1;
      }
    }
    return points;
  }, [serviceRequests, today]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ticket of monthlyRequests) {
      const category = ticket.category || 'Other';
      counts.set(category, (counts.get(category) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, count], index) => ({
        label,
        count,
        colour: ['#1763a6', '#f4c644', '#69519a', '#8fc4d1', '#dce7ef'][index],
      }));
  }, [monthlyRequests]);
  const categoryTotal = categories.reduce((sum, item) => sum + item.count, 0);
  let chartOffset = 0;
  const chartSegments = categories.map((item) => {
    const start = chartOffset;
    chartOffset += categoryTotal ? item.count / categoryTotal * 100 : 0;
    return `${item.colour} ${start}% ${chartOffset}%`;
  });

  const awaitingAction = (queue.data?.results ?? []).filter(ticketNeedsAttention).length;
  const workOrderCount = (workOrders.data?.summary.open ?? 0) + (workOrders.data?.summary.in_progress ?? 0);
  const urgentRequestCount = (queue.data?.results ?? []).filter(
    (ticket) => ticketNeedsAttention(ticket) && (ticket.priority === 'P1' || ticket.priority === 'P2')
  ).length;
  const dueSoonCount = (workOrders.data?.results ?? []).filter((order) => {
    if (!order.due_date || order.status === 'COMPLETED') return false;
    const dueAt = new Date(order.due_date).getTime();
    return dueAt >= Date.now() && dueAt <= Date.now() + DAY_MS;
  }).length;
  const issueSummary = issuance.data?.summary;
  const dueForReturn = issueSummary ? issueSummary.overdue + issueSummary.due_today : null;
  const resourceRows = resources.data?.results ?? [];
  const resourceTotal = resourceRows.reduce((sum, item) => sum + item.total, 0);
  const allocatedTotal = resourceRows.reduce((sum, item) => sum + item.allocated, 0);
  const utilisation = resourceTotal ? Math.round(allocatedTotal / resourceTotal * 100) : null;
  const upcomingBookings = (bookings.data?.bookings ?? [])
    .filter((booking) => new Date(booking.starts_at).getTime() >= Date.now())
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
    .slice(0, 5);
  const attentionRows = filteredRequests.filter(ticketNeedsAttention).slice(0, 4);
  const alerts = [
    ...(issuance.data?.results ?? []).filter((item) => item.status === 'overdue').slice(0, 1)
      .map((item) => ({ label: `Overdue return · ${item.resource}`, detail: `${item.issue_code} · ${item.campus}`, tone: 'red' })),
    ...(workOrders.data?.results ?? []).filter((item) => item.overdue).slice(0, 1)
      .map((item) => ({ label: `Maintenance due · ${item.title}`, detail: `${item.code} · ${item.campus}`, tone: 'amber' })),
    ...resourceRows.filter((item) => item.total > 0 && item.utilisation_percent >= 90).slice(0, 1)
      .map((item) => ({ label: `Capacity watch · ${item.name}`, detail: `${item.available} available across registered units`, tone: 'purple' })),
  ];
  const queryErrors = [queue, workOrders, resources, issuance, bookings].filter((query) => query.isError);
  const loading = [queue, workOrders, resources, issuance, bookings].some((query) => query.isPending);

  const maxActivity = Math.max(1, ...activity.flatMap((point) => [point.received, point.completed]));
  const chartPoints = (key: 'received' | 'completed') => activity.map((point, index) => {
    const x = 28 + index * 64;
    const y = 116 - point[key] / maxActivity * 84;
    return `${x},${y}`;
  }).join(' ');

  return (
    <main className="fac-overview">
      <header className="fac-topbar">
        <div className="fac-topbar__lead">
          <NavMenuButton />
          <nav aria-label="Breadcrumb" className="fac-breadcrumb">
            <Link to="/officer">Campus Operations</Link><span>/</span><span>Overview</span>
          </nav>
        </div>
        <div className="fac-topbar__tools">
          <label className="fac-search">
            <ClipboardList size={14} aria-hidden="true" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests, assets, work orders" aria-label="Search requests, assets, work orders" />
          </label>
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus filter">
            <option value="">All Campuses</option>
            {campusNames.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
          <Link className="fac-icon-link" to="/notifications" aria-label="Notifications"><Bell size={16} /></Link>
          <UserChip />
        </div>
      </header>

      <section className="fac-heading">
        <div>
          <p className="fac-eyebrow">FACILITIES MANAGEMENT · {user?.profile.campus || 'ALL CAMPUSES'}</p>
          <h1>Good morning, {user?.profile.fullName || 'Action Officer'}</h1>
          <p>Here is the current service and facilities position across Greenhill Academy.</p>
        </div>
        <div className="fac-heading__actions">
          {(user?.profile.role === 'Administrator' || user?.profile.role === 'Department Supervisor') && (
            <button type="button" className="fac-button" onClick={() => navigate('/dashboard')}>View reports <ArrowUpRight size={13} /></button>
          )}
          <button type="button" className="fac-button fac-button--primary" onClick={() => navigate('/work-orders')}><Plus size={14} /> Create work order</button>
        </div>
      </section>

      {queryErrors.length > 0 && (
        <p className="fac-error" role="alert">Some overview data could not be loaded. Please try again or open the relevant workspace page.</p>
      )}

      <section className="fac-metrics" aria-label="Facilities overview summary">
        <article className="fac-metric">
          <div><span>AWAITING ACTION</span><strong>{loading && !queue.data ? '…' : awaitingAction}</strong><small>{urgentRequestCount} urgent / high priority need attention</small></div>
          <span className="fac-metric__icon fac-metric__icon--gold"><Clock3 size={15} /></span>
        </article>
        <article className="fac-metric">
          <div><span>OPEN WORK ORDERS</span><strong>{loading && !workOrders.data ? '…' : workOrderCount}</strong><small>{dueSoonCount} due within 24 hours</small></div>
          <span className="fac-metric__icon fac-metric__icon--blue"><Wrench size={15} /></span>
        </article>
        <article className="fac-metric">
          <div><span>RESOURCE UTILISATION</span><strong>{utilisation == null ? (loading && !resources.data ? '…' : '—') : `${utilisation}%`}</strong><small>Across tracked assets &amp; facilities</small></div>
          <span className="fac-metric__icon fac-metric__icon--purple"><PackageCheck size={15} /></span>
        </article>
        <article className="fac-metric">
          <div><span>ITEMS DUE FOR RETURN</span><strong>{dueForReturn == null ? (loading && !issuance.data ? '…' : '—') : dueForReturn}</strong><small>{issueSummary?.overdue ?? 0} overdue · {issueSummary?.due_today ?? 0} due today</small></div>
          <span className="fac-metric__icon fac-metric__icon--green"><Check size={15} /></span>
        </article>
      </section>

      <div className="fac-columns">
        <div className="fac-column">
          <section className="fac-card fac-activity">
            <header className="fac-card__header">
              <div><h2>Service request activity</h2><p>Requests received and fulfilled · Last 7 days</p></div>
              <select aria-label="Activity period" defaultValue="7"><option value="7">Last 7 days</option></select>
            </header>
            <div className="fac-chart-legend"><span><i className="fac-dot fac-dot--blue" />Requests received</span><span><i className="fac-dot fac-dot--yellow" />Requests completed</span></div>
            <div className="fac-chart" role="img" aria-label="Service request activity for the last seven days">
              <div className="fac-chart__y"><span>{maxActivity}</span><span>{Math.round(maxActivity * .75)}</span><span>{Math.round(maxActivity * .5)}</span><span>{Math.round(maxActivity * .25)}</span><span>0</span></div>
              <svg viewBox="0 0 450 140" preserveAspectRatio="none" aria-hidden="true">
                {[24, 47, 70, 93, 116].map((y) => <line key={y} x1="20" x2="445" y1={y} y2={y} />)}
                <polyline className="fac-line fac-line--received" points={chartPoints('received')} />
                <polyline className="fac-line fac-line--completed" points={chartPoints('completed')} />
                {activity.map((point, index) => <circle key={point.key} className="fac-point" cx={28 + index * 64} cy={116 - point.received / maxActivity * 84} r="2.5" />)}
              </svg>
              <div className="fac-chart__x">{activity.map((point) => <span key={point.key}>{point.label}</span>)}</div>
            </div>
          </section>

          <section className="fac-card fac-attention">
            <header className="fac-card__header">
              <div><h2>Requests requiring attention</h2><p>Prioritised by urgency and submission time</p></div>
              <Link to="/officer/service-requests">View all requests <ArrowUpRight size={11} /></Link>
            </header>
            <div className="fac-table-wrap">
              <table className="fac-table">
                <thead><tr><th>Request</th><th>Requester</th><th>Required service</th><th>Priority</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {attentionRows.map((ticket) => (
                    <tr key={ticket.ticket_number}>
                      <td><button type="button" className="fac-ticket-link" onClick={() => navigate(`/officer/tickets/${encodeURIComponent(ticket.ticket_number)}`)}>{ticket.ticket_number}</button><small>{shortDate(ticket.created_at)}, {shortTime(ticket.created_at)}</small></td>
                      <td>{ticket.reported_by || 'Not provided'}<small>{ticket.department}</small></td>
                      <td>{ticket.category}<small>{ticket.campus}</small></td>
                      <td><span className={`fac-pill fac-pill--${ticket.priority?.toLowerCase() || 'normal'}`}>{ticket.priority || 'Normal'}</span></td>
                      <td><span className={`fac-pill fac-pill--${ticket.state.toLowerCase()}`}>{ticket.state_label}</span></td>
                      <td><button type="button" className="fac-review" onClick={() => navigate(`/officer/tickets/${encodeURIComponent(ticket.ticket_number)}`)}>Review <ArrowUpRight size={11} /></button></td>
                    </tr>
                  ))}
                  {attentionRows.length === 0 && <tr><td colSpan={6} className="fac-empty">{loading ? 'Loading requests…' : 'No requests currently need attention.'}</td></tr>}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="fac-column">
          <section className="fac-card fac-mix">
            <header className="fac-card__header"><div><h2>Request mix</h2><p>Current month · by service category</p></div><Link to="/officer/service-requests">Details</Link></header>
            <div className="fac-mix__body">
              <div className="fac-donut" style={{ background: chartSegments.length ? `conic-gradient(${chartSegments.join(', ')})` : '#e5edf3' }}>
                <span><strong>{categoryTotal}</strong><small>Requests</small></span>
              </div>
              <ul>{categories.map((item) => <li key={item.label}><i style={{ backgroundColor: item.colour }} /><span>{item.label}</span><strong>{categoryTotal ? Math.round(item.count / categoryTotal * 100) : 0}%</strong></li>)}
                {categories.length === 0 && <li className="fac-mix__empty">No service requests yet.</li>}
              </ul>
            </div>
          </section>

          <section className="fac-card fac-bookings">
            <header className="fac-card__header"><div><h2>Upcoming bookings</h2><p>Next 5 campus reservations</p></div><Link to="/bookings">Calendar <ArrowUpRight size={11} /></Link></header>
            <ul>{upcomingBookings.map((booking) => (
              <li key={booking.id}>
                <span className="fac-date"><strong>{new Date(booking.starts_at).getDate()}</strong><small>{new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(booking.starts_at)).toUpperCase()}</small></span>
                <span><strong>{booking.title} · {booking.resource}</strong><small>{booking.campus} · {shortTime(booking.starts_at)}{booking.ends_at ? `–${shortTime(booking.ends_at)}` : ''}</small></span>
              </li>
            ))}
              {upcomingBookings.length === 0 && <li className="fac-empty">{loading ? 'Loading bookings…' : 'No upcoming bookings.'}</li>}
            </ul>
          </section>

          <section className="fac-card fac-alerts">
            <header className="fac-card__header"><h2>Operational alerts</h2>{alerts.length > 0 && <span>{alerts.length} alerts</span>}</header>
            {alerts.length > 0 ? <ul>{alerts.map((alert) => <li key={alert.label}><i className={`fac-alert-dot fac-alert-dot--${alert.tone}`} /><span><strong>{alert.label}</strong><small>{alert.detail}</small></span></li>)}</ul> : <p className="fac-empty">{loading ? 'Checking for alerts…' : 'No operational alerts.'}</p>}
          </section>
        </aside>
      </div>
      <footer className="fac-footer">GREENHILL ACADEMY · FACILITIES &amp; CAMPUS SERVICES · CONCEPT PROTOTYPE</footer>
    </main>
  );
}
