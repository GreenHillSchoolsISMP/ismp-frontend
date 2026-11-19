import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Bell,
  CirclePlus,
  ChevronDown,
  Download,
  Search,
  ShieldCheck,
  ScrollText,
  SlidersHorizontal,
  Star,
  Tags,
  type LucideIcon,
} from 'lucide-react';
import './Admindashboard.css';
import { NavMenuButton } from '../../components/NavMenuButton';
import { useIdentity } from '../../hooks/useIdentity';
import { useActiveEscalations } from './activeEscalations';
import { fetchAdminRecentTickets } from '../Requests/requestsApi';
import { errorMessage, isApiError } from '../Requests/apiErrors';
import { STATUS_LABELS, formatRelativeTime } from '../Requests/requestFormat';
import type { Ticket } from '../Requests/requestTypes';
import { downloadExecutiveReportCsv, lastDaysPeriod } from '../../api/executiveReport';
import { saveBlob } from '../../utils/saveBlob';
import { SUMMARY_DAYS, useSlaSummary } from './slaSummary';
import { useFeedbackSummary } from './feedbackSummary';
import { rowOpen } from '../../utils/rowOpen';


interface AdminRecentRow {
  id: string;
  title: string;
  type: string;
  campus: string;
  severity: string;
  status: string;
  opened: string;
  openedAt: string;
  reporter: string;
  ticket: Ticket;
}

type AdminPriorityFilter = 'All' | 'P1' | 'P2' | 'P3' | 'P4';
type AdminDateFilter = 'all' | 'today' | 'yesterday' | 'last7days' | 'thisMonth';

const DATE_FILTER_OPTIONS: { value: AdminDateFilter; label: string }[] = [
  { value: 'all', label: 'All dates' },
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'last7days', label: 'Last 7 days' },
  { value: 'thisMonth', label: 'This month' },
];

const ACTIVE_ESCALATIONS_PREVIEW_LIMIT = 5;

/** Each recent list shows this many rows; "View all" opens the full queue. */
const RECENT_PREVIEW_LIMIT = 5;

function matchesDateFilter(value: string, filter: AdminDateFilter): boolean {
  if (filter === 'all') return true;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  if (filter === 'today') return date >= startOfToday && date < new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1
  );
  if (filter === 'yesterday') {
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);
    return date >= startOfYesterday && date < startOfToday;
  }
  if (filter === 'last7days') {
    const startOfWindow = new Date(startOfToday);
    startOfWindow.setDate(startOfWindow.getDate() - 6);
    return date >= startOfWindow && date < new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1
    );
  }
  return date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth();
}

function filterRecentRows(
  rows: AdminRecentRow[],
  query: string,
  priority: AdminPriorityFilter,
  dateFilter: AdminDateFilter
): AdminRecentRow[] {
  const search = query.trim().toLocaleLowerCase();
  return rows.filter((row) => {
    if (priority !== 'All' && row.severity !== priority) return false;
    if (!matchesDateFilter(row.openedAt, dateFilter)) return false;
    if (!search) return true;
    const { openedAt, ticket, ...searchable } = row;
    return Object.values(searchable).some((value) =>
      value.toLocaleLowerCase().includes(search)
    );
  });
}

function toAdminRecentRow(ticket: Ticket): AdminRecentRow {
  const reporter = ticket.requester.name;
  const campus = ticket.requester.department;
  return {
    id: ticket.id,
    title: ticket.title,
    type: ticket.category,
    campus:
      campus !== 'GreenHill' && campus !== ticket.location
        ? `${campus} · ${ticket.location}`
        : ticket.location,
    severity: ticket.priority,
    status: STATUS_LABELS[ticket.status],
    opened: formatRelativeTime(ticket.requestedAt),
    openedAt: ticket.requestedAt,
    reporter: reporter === 'You' ? 'Not provided' : reporter,
    ticket,
  };
}

export const Admindashboard: React.FC = () => {
  const navigate = useNavigate();
  const identity = useIdentity();
  const [incidentFilter, setIncidentFilter] = useState<AdminPriorityFilter>('All');
  const [serviceFilter, setServiceFilter] = useState<AdminPriorityFilter>('All');
  const [incidentDateFilter, setIncidentDateFilter] =
    useState<AdminDateFilter>('all');
  const [serviceDateFilter, setServiceDateFilter] =
    useState<AdminDateFilter>('all');
  const [incidentSearch, setIncidentSearch] = useState('');
  const [serviceSearch, setServiceSearch] = useState('');
  const [recentTickets, setRecentTickets] = useState<{
    incidents: Ticket[];
    serviceRequests: Ticket[];
  } | null>(null);
  const [recentTicketsLoading, setRecentTicketsLoading] = useState(true);
  const [recentTicketsError, setRecentTicketsError] = useState<string | null>(null);
  const [recentTicketsAttempt, setRecentTicketsAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRecentTicketsLoading(true);

    fetchAdminRecentTickets(controller.signal)
      .then((tickets) => {
        if (!active) return;
        setRecentTickets(tickets);
        setRecentTicketsError(null);
      })
      .catch((cause: unknown) => {
        if (!active || (isApiError(cause) && cause.code === 'aborted')) return;
        setRecentTicketsError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setRecentTicketsLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [recentTicketsAttempt]);

  const incidents = useMemo(
    () =>
      filterRecentRows(
        (recentTickets?.incidents ?? []).map(toAdminRecentRow),
        incidentSearch,
        incidentFilter,
        incidentDateFilter
      ),
    [recentTickets, incidentSearch, incidentFilter, incidentDateFilter]
  );
  const serviceRequests = useMemo(
    () =>
      filterRecentRows(
        (recentTickets?.serviceRequests ?? []).map(toAdminRecentRow),
        serviceSearch,
        serviceFilter,
        serviceDateFilter
      ),
    [recentTickets, serviceSearch, serviceFilter, serviceDateFilter]
  );
  const escalations = useActiveEscalations();
  const visibleEscalations = escalations.rows.slice(0, ACTIVE_ESCALATIONS_PREVIEW_LIMIT);
  const openTicket = (ticketNumber: string, ticket?: Ticket) => {
    navigate(`/requests/${encodeURIComponent(ticketNumber)}`, {
      state: { ticket, from: '/admin' },
    });
  };
  const summary = useSlaSummary();
  const feedback = useFeedbackSummary();
  const lowRatings =
    (feedback.summary?.distribution?.['1'] ?? 0) +
    (feedback.summary?.distribution?.['2'] ?? 0);
  const summaryValue = (value: string): string =>
    summary.failed ? '—' : summary.loading ? '…' : value;
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const exportReport = async () => {
    setExporting(true);
    setExportError('');
    try {
      const blob = await downloadExecutiveReportCsv(lastDaysPeriod(SUMMARY_DAYS));
      saveBlob(blob, `executive-report-last-${SUMMARY_DAYS}-days.csv`);
    } catch (cause) {
      setExportError(errorMessage(cause));
    } finally {
      setExporting(false);
    }
  };
  return (
    <div className="admin-dashboard-wrapper">

      {/* MAIN CONTENT AREA */}
      <main className="admin-main-content">
        
        {/* TOP BAR */}
        <header className="admin-topbar">
          <div className="nav-lead">
            <NavMenuButton />
            <div className="admin-topbar-heading">
              <h1 className="admin-topbar-title">ISMP Admin Dashboard</h1>
              <p className="admin-topbar-sub">{identity.line}</p>
            </div>
          </div>
          <div className="admin-topbar-right">
            <Bell size={18} className="admin-topbar-bell" onClick={() => navigate('/notifications')} />
            <div className="admin-user-pill">
              <span className="admin-user-name">{identity.name}</span>
              <span className="admin-user-role">{identity.role}</span>
              <div className="admin-user-avatar" aria-hidden="true">{identity.initials}</div>
              <ChevronDown size={14} className="admin-user-chevron" />
            </div>
          </div>
        </header>

        {/* EXECUTIVE OVERVIEW SECTION */}
        <section className="admin-section-card">
          <div className="admin-section-header">
            <h3>Executive Overview</h3>
            <div className="admin-overview-actions">
              <button className="admin-btn-secondary" onClick={() => navigate('/sla-configuration')}>
                <SlidersHorizontal size={14} /> Configure SLA Timers
              </button>
              <button className="admin-btn-secondary" onClick={() => navigate('/admin/catalogue')}>
                <Tags size={14} /> Manage Categories
              </button>
              <button className="admin-btn-secondary" onClick={() => navigate('/admin/faqs')}>
                <CirclePlus size={14} /> Add FAQ
              </button>
              <button
                className="admin-btn-secondary"
                data-testid="admin-audit-log"
                onClick={() => navigate('/admin/audit-log')}
              >
                <ScrollText size={14} /> Audit Log
              </button>
              <button className="admin-btn-secondary" onClick={exportReport} disabled={exporting}>
                <Download size={14} /> {exporting ? 'Exporting…' : 'Export Report'}
              </button>
            </div>
          </div>
          {exportError && (
            <p className="sla-field-error" role="alert">
              Export failed: {exportError}
            </p>
          )}

          <div className="admin-metrics-grid">
                        <MetricCard
              title={`Incident SLA Compliance (${SUMMARY_DAYS} days)`}
              value={summaryValue(
                summary.sla?.compliance_rate == null ? '—' : `${summary.sla.compliance_rate}%`
              )}
              note="Resolved within their SLA"
              icon={ShieldCheck}
              tone="green"
            />
            <MetricCard
              title={`SLA Breaches (${SUMMARY_DAYS} days)`}
              value={summaryValue(String(summary.sla?.breached ?? 0))}
              note="Past their deadline"
              icon={Activity}
              tone="rose"
            />
            <MetricCard
              title="Active Escalations"
              value={
                escalations.error
                  ? '—'
                  : escalations.loading && escalations.rows.length === 0
                    ? '…'
                    : String(escalations.rows.length)
              }
              note="Open and escalated"
              icon={AlertTriangle}
              tone="amber"
            />
            <MetricCard
              title={`Customer satisfaction (${SUMMARY_DAYS} days)`}
              value={
                feedback.failed
                  ? '—'
                  : feedback.loading
                    ? '…'
                    : feedback.summary?.average == null
                      ? '—'
                      : `${feedback.summary.average.toFixed(1)} / 5`
              }
              note={
                feedback.summary && feedback.summary.count > 0
                  ? `${feedback.summary.count} ${feedback.summary.count === 1 ? 'rating' : 'ratings'}${lowRatings > 0 ? ` · ${lowRatings} low` : ''}`
                  : feedback.loading || feedback.failed
                    ? undefined
                    : 'No ratings yet'
              }
              icon={Star}
              tone="blue"
            />
          </div>
        </section>

             <section className="admin-table-card" aria-labelledby="active-escalations-title">
          <div className="admin-table-header">
            <div>
              <h3 id="active-escalations-title">Active escalations</h3>
              <p className="admin-escalation-policy">
                Open tickets escalated by hand, left unpicked, or close to or past their SLA target.
              </p>
            </div>
            <div className="admin-escalation-header-actions">
              <span className="admin-escalation-count" data-testid="admin-escalation-count">
                {escalations.rows.length} active
              </span>
              {(escalations.rows.length > ACTIVE_ESCALATIONS_PREVIEW_LIMIT ||
                escalations.truncated) && (
                <button
                  type="button"
                  className="admin-btn-secondary"
                  data-testid="admin-escalations-view-all"
                  onClick={() => navigate('/admin/escalations')}
                >
                  View all
                </button>
              )}
            </div>
          </div>

          {escalations.error && (
            <p className="sla-field-error" role="alert">
              Unable to load escalations: {escalations.error}{' '}
              <button type="button" onClick={escalations.retry}>
                Retry
              </button>
            </p>
          )}

          {escalations.rows.length > 0 ? (
            <div className="admin-table-responsive">
              <table className="admin-data-table" id="active-escalations-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Department</th>
                    <th>Campus</th>
                    <th>Owner</th>
                    <th>Current tier</th>
                    <th>Latest reason</th>
                    <th>Last escalated</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleEscalations.map((row) => (
                    <tr key={row.ticketNumber} data-testid={`admin-escalation-row-${row.ticketNumber}`} {...rowOpen(() => openTicket(row.ticketNumber))}>
                      <td>
                        <button
                          type="button"
                          className="admin-escalation-ticket"
                          data-testid={`admin-escalation-open-${row.ticketNumber}`}
                          onClick={() => openTicket(row.ticketNumber)}
                        >
                          <strong>{row.ticketNumber}</strong>
                          <span>{row.title}</span>
                        </button>
                      </td>
                      <td>{row.department}</td>
                      <td>{row.campus}</td>
                      <td>{row.owner}</td>
                      <td>
                        <span className={`admin-tier-badge tier-${row.tier}`}>Tier {row.tier}</span>
                      </td>
                      <td>
                        {row.reason}
                        {row.note && <small>{row.escalatedBy ? `${row.escalatedBy}: ` : ''}{row.note}</small>}
                      </td>
                      <td>
                        {new Date(row.lastAt).toLocaleString()}
                        <small>{row.events} {row.events === 1 ? 'event' : 'events'}</small>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="admin-escalation-empty">
              {escalations.loading
                ? 'Loading escalations…'
                : escalations.error
                  ? 'Escalations are unavailable right now.'
                  : 'No open tickets are escalated.'}
            </p>
          )}
          {escalations.truncated && (
            <p className="sla-field-help">Showing the most recent escalation events only.</p>
          )}
        </section>

        {/* RECENT INCIDENTS TABLE */}
        <section className="admin-table-card">
          <div className="admin-table-header">
            <div>
              <h3>Recent Incidents</h3>
              <p className="admin-table-sub">
                {incidents.length > RECENT_PREVIEW_LIMIT
                  ? `Showing the latest ${RECENT_PREVIEW_LIMIT} of ${incidents.length}`
                  : `${incidents.length} shown`}
              </p>
            </div>
            <div className="admin-table-tools">
              <SearchField
                label="Search recent incidents"
                value={incidentSearch}
                onChange={setIncidentSearch}
              />
              <FilterPills
                active={incidentFilter}
                onChange={setIncidentFilter}
                dateFilter={incidentDateFilter}
                onDateChange={setIncidentDateFilter}
                dateLabel="Filter recent incidents by date"
              />
            </div>
          </div>

          <div className="admin-table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Campus</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Opened</th>
                  <th>Reported By</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {incidents.slice(0, RECENT_PREVIEW_LIMIT).map((incident) => (
                <IncidentRow key={incident.id} {...incident} onOpen={() => openTicket(incident.id, incident.ticket)} />
                ))}
                {incidents.length === 0 && (
                  <tr>
                    <td colSpan={9} className="admin-search-empty" role={recentTicketsError && !recentTickets ? 'alert' : undefined}>
                      {recentTicketsError && !recentTickets ? (
                        <>
                          Unable to load incidents: {recentTicketsError}{' '}
                          <button type="button" onClick={() => setRecentTicketsAttempt((attempt) => attempt + 1)}>
                            Retry
                          </button>
                        </>
                      ) : recentTicketsLoading && !recentTickets ? (
                        'Loading incidents…'
                      ) : recentTickets?.incidents.length === 0 ? (
                        'No incidents found.'
                      ) : (
                        'No incidents match this search.'
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="admin-table-footer">
            <a href="/dashboard/all-incidents" onClick={(e) => { e.preventDefault(); navigate('/dashboard/all-incidents') }}>
              View all incidents ›
          </a>
          </div>
        </section>

        {/* RECENT SERVICE REQUESTS TABLE */}
        <section className="admin-table-card">
          <div className="admin-table-header">
            <div>
              <h3>Recent Service Requests</h3>
              <p className="admin-table-sub">
                {serviceRequests.length > RECENT_PREVIEW_LIMIT
                  ? `Showing the latest ${RECENT_PREVIEW_LIMIT} of ${serviceRequests.length}`
                  : `${serviceRequests.length} shown`}
              </p>
            </div>
            <div className="admin-table-tools">
              <SearchField
                label="Search recent service requests"
                value={serviceSearch}
                onChange={setServiceSearch}
              />
              <FilterPills
                active={serviceFilter}
                onChange={setServiceFilter}
                dateFilter={serviceDateFilter}
                onDateChange={setServiceDateFilter}
                dateLabel="Filter recent service requests by date"
              />
            </div>
          </div>

          <div className="admin-table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Campus</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Opened</th>
                  <th>Reported By</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {serviceRequests.slice(0, RECENT_PREVIEW_LIMIT).map((request) => (
                  <IncidentRow key={request.id} {...request} onOpen={() => openTicket(request.id, request.ticket)} />
                ))}
                {serviceRequests.length === 0 && (
                  <tr>
                    <td colSpan={9} className="admin-search-empty" role={recentTicketsError && !recentTickets ? 'alert' : undefined}>
                      {recentTicketsError && !recentTickets ? (
                        <>
                          Unable to load service requests: {recentTicketsError}{' '}
                          <button type="button" onClick={() => setRecentTicketsAttempt((attempt) => attempt + 1)}>
                            Retry
                          </button>
                        </>
                      ) : recentTicketsLoading && !recentTickets ? (
                        'Loading service requests…'
                      ) : recentTickets?.serviceRequests.length === 0 ? (
                        'No service requests found.'
                      ) : (
                        'No service requests match this search.'
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="admin-table-footer">
          <a href="/dashboard/all-requests" onClick={(e) => { e.preventDefault(); navigate('/dashboard/all-requests') }}>
            View all requests ›
          </a>
          </div>
        </section>

      </main>

    </div>
  );
};

/* REUSABLE SUB-COMPONENTS */

const SearchField: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => (
  <div className="admin-search-box">
    <Search size={14} aria-hidden="true" />
    <input
      type="search"
      aria-label={label}
      placeholder={label}
      value={value}
      onChange={(event) => onChange(event.currentTarget.value)}
    />
  </div>
);

const MetricCard: React.FC<{
  title: string;
  value: string;
  icon: LucideIcon;
  tone: 'green' | 'blue' | 'amber' | 'rose';
  note?: string;
}> = ({ title, value, icon: Icon, tone, note }) => (
  <div className={`admin-metric-card tone-${tone}`}>
    <div className="admin-metric-body">
      <span className="admin-metric-title">{title}</span>
      <h2 className="admin-metric-value">{value}</h2>
      {note && <span className="admin-metric-note">{note}</span>}
    </div>
    <span className="admin-metric-icon" aria-hidden="true">
      <Icon size={20} strokeWidth={1.9} />
    </span>
  </div>
);

const FilterPills: React.FC<{
  active: AdminPriorityFilter;
  onChange: (value: AdminPriorityFilter) => void;
  dateFilter: AdminDateFilter;
  onDateChange: (value: AdminDateFilter) => void;
  dateLabel: string;
}> = ({ active, onChange, dateFilter, onDateChange, dateLabel }) => (
  <div className="admin-filter-pills">
    {(['All', 'P1', 'P2', 'P3', 'P4'] as AdminPriorityFilter[]).map((item) => (
      <button
        key={item}
        type="button"
        onClick={() => onChange(item)}
        className={`admin-pill-btn ${active === item ? 'active' : ''}`}
        aria-pressed={active === item}
      >
        {item}
      </button>
    ))}
    <select
      className="admin-pill-btn dropdown-pill"
      aria-label={dateLabel}
      value={dateFilter}
      onChange={(event) => {
        const selected = DATE_FILTER_OPTIONS.find(
          (option) => option.value === event.currentTarget.value
        );
        if (selected) onDateChange(selected.value);
      }}
    >
      {DATE_FILTER_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </div>
);

const IncidentRow: React.FC<{ id: string; title: string; type: string; campus: string; severity: string; status: string; opened: string; reporter: string; onOpen: () => void }> = ({ id, title, type, campus, severity, status, opened, reporter, onOpen }) => {
  const getStatusClass = (st: string) => {
    switch(st) {
      case 'Investigating': return 'status-investigating';
      case 'In Progress': return 'status-inprogress';
      case 'Needs Review': return 'status-review';
      default: return '';
    }
  };

  return (
    <tr {...rowOpen(onOpen)}>
      <td className="cell-id"><button type="button" className="admin-row-link" onClick={onOpen}>{id}</button></td>
      <td className="cell-title">{title}</td>
      <td className="cell-type">{type}</td>
      <td className="cell-campus">{campus}</td>
      <td><span className={`severity-badge ${severity.toLowerCase()}`}>{severity}</span></td>
      <td><span className={`status-pill ${getStatusClass(status)}`}>{status}</span></td>
      <td className="cell-opened">{opened}</td>
      <td className="cell-owner">
        <div className="owner-avatar-sm">{reporter[0]}</div>
        {reporter}
      </td>
      <td className="cell-action"><button type="button" className="admin-row-open" aria-label={`Open ${id}`} onClick={onOpen}>Open ›</button></td>
    </tr>
  );
};

export default Admindashboard;
