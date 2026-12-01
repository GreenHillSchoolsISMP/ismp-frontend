import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Boxes, Check, ClipboardList, Clock3, Download } from 'lucide-react';
import { NavMenuButton } from '../../components/NavMenuButton';
import { UserChip } from '../../components/UserChip';
import { fetchOfficerQueue, type OfficerQueueItemDto } from '../../api/officer';
import { fetchWorkOrders } from '../../api/workOrders';
import { fetchResources } from '../../api/resources';
import { fetchIssuance } from '../../api/issuance';
import { saveBlob } from '../../utils/saveBlob';
import '../FacilitiesOverview/FacilitiesOverview.css';
import './FacilitiesReports.css';

const PAGE_SIZE = 100;

async function fetchAllServiceRequests(signal?: AbortSignal): Promise<OfficerQueueItemDto[]> {
  const first = await fetchOfficerQueue({ page: 1, pageSize: PAGE_SIZE, kind: 'service' }, signal);
  const pageSize = first.page_size || PAGE_SIZE;
  const pageCount = first.total_pages ?? Math.ceil(first.count / pageSize);
  const results = [...first.results];

  for (let firstPage = 2; firstPage <= pageCount; firstPage += 8) {
    const lastPage = Math.min(firstPage + 7, pageCount);
    const pages = await Promise.all(
      Array.from({ length: lastPage - firstPage + 1 }, (_, index) =>
        fetchOfficerQueue({ page: firstPage + index, pageSize, kind: 'service' }, signal)
      )
    );
    results.push(...pages.flatMap((page) => page.results));
  }
  return results;
}

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function monthTitle(value: string): string {
  const [year, month] = value.split('-').map(Number);
  return new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' })
    .format(new Date(year, month - 1, 1));
}

function completed(ticket: OfficerQueueItemDto): boolean {
  return ticket.state === 'RESOLVED' || ticket.state === 'CLOSED' || ticket.lifecycle === 'completed';
}

function csvCell(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export default function FacilitiesReports() {
  const currentMonth = useMemo(() => monthKey(new Date()), []);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);
  const [campus, setCampus] = useState('');
  const [search, setSearch] = useState('');

  const requests = useQuery({
    queryKey: ['facilities-overview', 'all-service-requests'],
    queryFn: ({ signal }) => fetchAllServiceRequests(signal),
    staleTime: 60_000,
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

  const months = useMemo(() => Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    return { key: monthKey(date), label: new Intl.DateTimeFormat(undefined, { month: 'short' }).format(date) };
  }), []);
  const allRequests = requests.data ?? [];
  const searchTerm = search.trim().toLocaleLowerCase();
  const reportRequests = allRequests.filter((ticket) =>
    (!campus || ticket.campus === campus) &&
    (!searchTerm || [ticket.ticket_number, ticket.title, ticket.category, ticket.campus]
      .some((value) => value.toLocaleLowerCase().includes(searchTerm)))
  );
  const campusNames = [...new Set([
    ...allRequests.map((ticket) => ticket.campus),
    ...(workOrders.data?.results ?? []).map((order) => order.campus),
    ...(resources.data?.results ?? []).map((resource) => resource.campus),
    ...(issuance.data?.results ?? []).map((issue) => issue.campus),
  ].filter(Boolean))].sort();
  const monthRequests = useMemo(
    () => reportRequests.filter((ticket) => monthKey(new Date(ticket.created_at)) === selectedMonth),
    [reportRequests, selectedMonth]
  );
  const volume = useMemo(() => months.map((month) => ({
    ...month,
    count: reportRequests.filter((ticket) => monthKey(new Date(ticket.created_at)) === month.key).length,
  })), [reportRequests, months]);
  const categories = useMemo(() => {
    const map = new Map<string, { requests: number; fulfilled: number }>();
    for (const ticket of monthRequests) {
      const current = map.get(ticket.category) ?? { requests: 0, fulfilled: 0 };
      current.requests += 1;
      if (completed(ticket)) current.fulfilled += 1;
      map.set(ticket.category, current);
    }
    return [...map.entries()]
      .map(([category, counts]) => ({ category, ...counts }))
      .sort((a, b) => b.requests - a.requests || a.category.localeCompare(b.category));
  }, [monthRequests]);
  const campuses = useMemo(() => {
    const map = new Map<string, number>();
    for (const ticket of monthRequests) map.set(ticket.campus || 'Campus not recorded', (map.get(ticket.campus || 'Campus not recorded') ?? 0) + 1);
    return [...map.entries()].map(([campus, count]) => ({ campus, count }))
      .sort((a, b) => b.count - a.count).slice(0, 5);
  }, [monthRequests]);

  const fulfilledCount = monthRequests.filter(completed).length;
  const fulfilmentRate = monthRequests.length ? Math.round(fulfilledCount / monthRequests.length * 100) : null;
  const responseHours = monthRequests
    .filter((ticket) => ticket.accepted_at)
    .map((ticket) => (new Date(ticket.accepted_at!).getTime() - new Date(ticket.created_at).getTime()) / 3_600_000)
    .filter((hours) => Number.isFinite(hours) && hours >= 0);
  const averageResponse = responseHours.length
    ? `${(responseHours.reduce((sum, hours) => sum + hours, 0) / responseHours.length).toFixed(1)} hrs`
    : null;
  const resourceRows = (resources.data?.results ?? []).filter((row) =>
    (!campus || row.campus === campus) &&
    (!searchTerm || [row.name, row.code, row.campus].some((value) => value.toLocaleLowerCase().includes(searchTerm)))
  );
  const workOrderRows = (workOrders.data?.results ?? []).filter((row) =>
    (!campus || row.campus === campus) &&
    (!searchTerm || [row.title, row.code, row.campus].some((value) => value.toLocaleLowerCase().includes(searchTerm)))
  );
  const issueRows = (issuance.data?.results ?? []).filter((row) =>
    (!campus || row.campus === campus) &&
    (!searchTerm || [row.resource, row.issue_code, row.campus].some((value) => value.toLocaleLowerCase().includes(searchTerm)))
  );
  const totalAssets = resourceRows.reduce((sum, row) => sum + row.total, 0);
  const allocatedAssets = resourceRows.reduce((sum, row) => sum + row.allocated, 0);
  const utilisation = totalAssets ? Math.round(allocatedAssets / totalAssets * 100) : null;
  const maxVolume = Math.max(1, ...volume.map((month) => month.count));
  const overdueWorkOrders = workOrderRows.filter((order) => order.overdue).length;
  const pendingRequests = reportRequests.filter((ticket) => ticket.lifecycle === 'pending').length;
  const repairAssets = resourceRows.reduce((sum, row) => sum + row.under_repair, 0);
  const overdueIssues = issueRows.filter((issue) => issue.status === 'overdue').length;
  const noCustodian = resourceRows.filter((row) => row.custodian_id == null).length;
  const loading = [requests, workOrders, resources, issuance].some((query) => query.isPending);
  const failed = [requests, workOrders, resources, issuance].some((query) => query.isError);

  const exportReport = () => {
    const rows = [
      ['Facilities reports & analytics', monthTitle(selectedMonth)],
      ['Requests received', monthRequests.length],
      ['Fulfilment rate', fulfilmentRate == null ? 'Not available' : `${fulfilmentRate}%`],
      ['Average response', averageResponse ?? 'Not available'],
      ['Asset utilisation', utilisation == null ? 'Not available' : `${utilisation}%`],
      [],
      ['Monthly request volume'],
      ['Month', 'Requests'],
      ...volume.map((month) => [monthTitle(month.key), month.count]),
      [],
      ['Requests by campus'],
      ['Campus', 'Requests'],
      ...campuses.map((item) => [item.campus, item.count]),
      [],
      ['Service category performance'],
      ['Category', 'Requests', 'Fulfilled', 'Rate'],
      ...categories.map((item) => [item.category, item.requests, item.fulfilled, item.requests ? `${Math.round(item.fulfilled / item.requests * 100)}%` : '—']),
      [],
      ['Control indicators', 'Items'],
      ['Overdue work orders', overdueWorkOrders],
      ['Requests awaiting approval', pendingRequests],
      ['Assets marked for repair', repairAssets],
      ['Overdue shared items', overdueIssues],
      ['Resource records without custodian', noCustodian],
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((cell) => csvCell(cell ?? '')).join(',')).join('\r\n')}`;
    saveBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `facilities-report-${selectedMonth}.csv`);
  };

  return (
    <main className="fac-overview fac-reports">
      <header className="fac-topbar">
        <div className="fac-topbar__lead">
          <NavMenuButton />
          <nav aria-label="Breadcrumb" className="fac-breadcrumb">
            <Link to="/facilities-overview">Campus Operations</Link><span>/</span><span>Reports &amp; analytics</span>
          </nav>
        </div>
        <div className="fac-topbar__tools">
          <label className="fac-search"><ClipboardList size={14} aria-hidden="true" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search requests, assets, work orders" aria-label="Search requests, assets, work orders" /></label>
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus filter"><option value="">All Campuses</option>{campusNames.map((name) => <option key={name} value={name}>{name}</option>)}</select>
          <Link className="fac-icon-link" to="/notifications" aria-label="Notifications"><Bell size={16} /></Link>
          <UserChip />
        </div>
      </header>

      <section className="fac-heading fac-reports__heading">
        <div>
          <p className="fac-eyebrow">PERFORMANCE &amp; ACCOUNTABILITY</p>
          <h1>Reports &amp; analytics</h1>
          <p>Understand demand, utilisation, fulfilment performance and maintenance trends.</p>
        </div>
        <div className="fac-heading__actions">
          <label className="fr-month">
            <span className="fr-sr">Report month</span>
            <select value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)} aria-label="Report month">
              {months.slice().reverse().map((month) => <option key={month.key} value={month.key}>{monthTitle(month.key)}</option>)}
            </select>
          </label>
          <button type="button" className="fac-button fac-button--primary" onClick={exportReport} disabled={loading}><Download size={13} /> Export report</button>
        </div>
      </section>

      {failed && <p className="fac-error" role="alert">Some report data could not be loaded. Please try again later.</p>}

      <section className="fac-metrics fr-metrics" aria-label="Report summary">
        <article className="fac-metric"><div><span>REQUESTS RECEIVED</span><strong>{requests.isPending ? '…' : monthRequests.length}</strong><small>{monthTitle(selectedMonth)} · all categories</small></div><i className="fr-icon fr-icon--blue"><ClipboardList size={14} /></i></article>
        <article className="fac-metric"><div><span>FULFILMENT RATE</span><strong>{requests.isPending ? '…' : fulfilmentRate == null ? '—' : `${fulfilmentRate}%`}</strong><small>Fulfilled service requests</small></div><i className="fr-icon fr-icon--green"><Check size={14} /></i></article>
        <article className="fac-metric"><div><span>AVERAGE RESPONSE</span><strong>{requests.isPending ? '…' : averageResponse ?? '—'}</strong><small>Submission to first action</small></div><i className="fr-icon fr-icon--purple"><Clock3 size={14} /></i></article>
        <article className="fac-metric"><div><span>ASSET UTILISATION</span><strong>{resources.isPending ? '…' : utilisation == null ? '—' : `${utilisation}%`}</strong><small>Across tracked assets &amp; facilities</small></div><i className="fr-icon fr-icon--gold"><Boxes size={14} /></i></article>
      </section>

      <div className="fr-grid">
        <section className="fac-card fr-volume">
          <header className="fac-card__header"><div><h2>Monthly request volume</h2><p>Requests received by month</p></div><small>{selectedMonth.slice(0, 4)}</small></header>
          <div className="fr-bars" role="img" aria-label={`Monthly service request volume ending ${monthTitle(selectedMonth)}`}>
            {volume.map((month) => (
              <div className={`fr-bar-column${month.key === selectedMonth ? ' is-selected' : ''}`} key={month.key}>
                <strong>{month.count}</strong><span style={{ height: `${Math.max(3, month.count / maxVolume * 100)}%` }} /><small>{month.label}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="fac-card fr-campuses">
          <header className="fac-card__header"><div><h2>Requests by campus</h2><p>{monthTitle(selectedMonth)}</p></div></header>
          <div className="fr-campus-list">
            {campuses.map((item, index) => (
              <div className="fr-campus" key={item.campus}>
                <div><strong>{item.campus}</strong><span>{item.count} requests · {monthRequests.length ? Math.round(item.count / monthRequests.length * 100) : 0}%</span></div>
                <i><span className={index === 0 ? 'is-blue' : 'is-gold'} style={{ width: `${monthRequests.length ? item.count / monthRequests.length * 100 : 0}%` }} /></i>
              </div>
            ))}
            {campuses.length === 0 && <p className="fac-empty">{loading ? 'Loading campus data…' : 'No requests for this month.'}</p>}
            <p className="fr-campus-note">Campus comparisons use service requests recorded for the selected month.</p>
          </div>
        </section>

        <section className="fac-card fr-categories">
          <header className="fac-card__header"><div><h2>Service category performance</h2><p>Share of requests and fulfilment</p></div></header>
          <div className="fr-table-wrap">
            <table className="fr-table">
              <thead><tr><th>Category</th><th>Requests</th><th>Fulfilled</th><th>Rate</th></tr></thead>
              <tbody>
                {categories.map((item) => (
                  <tr key={item.category}><td>{item.category}</td><td>{item.requests}</td><td>{item.fulfilled}</td><td><strong>{Math.round(item.fulfilled / item.requests * 100)}%</strong></td></tr>
                ))}
                {categories.length === 0 && <tr><td colSpan={4} className="fac-empty">{loading ? 'Loading category data…' : 'No service requests for this month.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="fac-card fr-controls">
          <header className="fac-card__header"><div><h2>Control indicators</h2><p>Items requiring management attention</p></div></header>
          <ul>
            <li><span>Overdue work orders</span><strong className="is-red">{workOrders.isPending ? '…' : overdueWorkOrders}</strong></li>
            <li><span>Requests awaiting approval</span><strong className="is-gold">{requests.isPending ? '…' : pendingRequests}</strong></li>
            <li><span>Assets marked for repair</span><strong className="is-blue">{resources.isPending ? '…' : repairAssets}</strong></li>
            <li><span>Overdue shared items</span><strong className="is-red">{issuance.isPending ? '…' : overdueIssues}</strong></li>
            <li><span>Resource records without custodian</span><strong className="is-gold">{resources.isPending ? '…' : noCustodian}</strong></li>
          </ul>
        </section>
      </div>
      <footer className="fac-footer">GREENHILL ACADEMY · FACILITIES &amp; CAMPUS SERVICES · CONCEPT PROTOTYPE</footer>
    </main>
  );
}
