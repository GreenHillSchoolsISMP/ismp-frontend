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
  Tags,
  type LucideIcon,
} from 'lucide-react';
import './Admindashboard.css';
import { NavMenuButton } from '../../components/NavMenuButton';
import { useIdentity } from '../../hooks/useIdentity';
import { CAMPUS_QUEUE_TICKETS, TECHNICIANS } from '../../data/mockData';
import { fetchAdminRecentTickets } from '../Requests/requestsApi';
import { errorMessage, isApiError } from '../Requests/apiErrors';
import { STATUS_LABELS, formatRelativeTime } from '../Requests/requestFormat';
import type { Ticket } from '../Requests/requestTypes';
import { escalationForTicket, useTicketEscalations } from '../../utils/ticketEscalations';
import { useTicketProgress, withProgress } from '../../utils/ticketProgress';
import {
  ALL_DAYS,
  readSlaConfiguration,
  saveSlaConfiguration,
  type SlaConfiguration,
} from '../../utils/slaConfiguration';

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
    const { openedAt, ...searchable } = row;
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
  const progress = useTicketProgress();
  const tickets = useMemo(
    () => CAMPUS_QUEUE_TICKETS.map((ticket) => withProgress(ticket, progress)),
    [progress]
  );
  const { escalations, error: escalationError } = useTicketEscalations(tickets);
  const activeEscalations = escalationError
    ? []
    : tickets.filter((ticket) => {
        const escalation = escalationForTicket(ticket.id, escalations);
        return ticket.status !== 'Resolved' && (escalation?.currentTier ?? 0) > 0;
      });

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
              <button className="admin-btn-secondary">
                <Download size={14} /> Export Report
              </button>
            </div>
          </div>

          <div className="admin-metrics-grid">
            <MetricCard title="Cross-Campus Uptime" value="99.94%" icon={Activity} tone="green" />
            <MetricCard title="SLA Compliance Rate" value="94.2%" icon={ShieldCheck} tone="blue" />
            <MetricCard
              title="Active Automatic Escalations"
              value={escalationError ? '—' : String(activeEscalations.length)}
              icon={AlertTriangle}
              tone="amber"
            />
          </div>
        </section>

        <section className="admin-table-card" aria-labelledby="automatic-escalations-title">
          <div className="admin-table-header">
            <div>
              <h3 id="automatic-escalations-title">Active automatic escalations</h3>
              <p className="admin-escalation-policy">
                Unresolved tickets advance at 1×, 2× and 3× their configured SLA target during school working hours.
              </p>
            </div>
            <span className="admin-escalation-count" data-testid="admin-escalation-count">
              {activeEscalations.length} active
            </span>
          </div>

          {escalationError && <p className="sla-field-error" role="alert">{escalationError}</p>}

          {activeEscalations.length > 0 ? (
            <div className="admin-table-responsive">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Department</th>
                    <th>Campus</th>
                    <th>Owner</th>
                    <th>Current tier</th>
                    <th>Escalation history</th>
                  </tr>
                </thead>
                <tbody>
                  {activeEscalations.map((ticket) => {
                    const escalation = escalationForTicket(ticket.id, escalations);
                    if (!escalation) return null;
                    const latest = escalation.history.at(-1);
                    const owner = TECHNICIANS.find((technician) => technician.id === ticket.assigneeId)?.name
                      ?? 'Unassigned';
                    return (
                      <tr key={ticket.id} data-testid={`admin-escalation-row-${ticket.id}`}>
                        <td>
                          <button
                            type="button"
                            className="admin-escalation-ticket"
                            data-testid={`admin-escalation-open-${ticket.id}`}
                            onClick={() => navigate(`/dashboard/tickets/${encodeURIComponent(ticket.id)}`, {
                              state: { tickets },
                            })}
                          >
                            <strong>{ticket.id}</strong>
                            <span>{ticket.title}</span>
                          </button>
                        </td>
                        <td>{ticket.department}</td>
                        <td>{ticket.campus}</td>
                        <td>{owner}</td>
                        <td><span className={`admin-tier-badge tier-${escalation.currentTier}`}>Tier {escalation.currentTier}</span></td>
                        <td>
                          {escalation.history.length} {escalation.history.length === 1 ? 'event' : 'events'}
                          {latest && <small>{new Date(latest.occurredAt).toLocaleString()}</small>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="admin-escalation-empty">
              {escalationError
                ? 'Escalations are unavailable until the SLA settings issue is resolved.'
                : 'No unresolved tickets have passed their SLA target.'}
            </p>
          )}
        </section>

        {/* RECENT INCIDENTS TABLE */}
        <section className="admin-table-card">
          <div className="admin-table-header">
            <h3>Recent Incidents</h3>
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
                {incidents.map((incident) => (
                  <IncidentRow key={incident.id} {...incident} />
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
            <a href="#all" onClick={(e) => e.preventDefault()}>View all incidents ›</a>
          </div>
        </section>

        {/* RECENT SERVICE REQUESTS TABLE */}
        <section className="admin-table-card">
          <div className="admin-table-header">
            <h3>Recent Service Requests</h3>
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
                {serviceRequests.map((request) => (
                  <IncidentRow key={request.id} {...request} />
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
            <a href="#all" onClick={(e) => e.preventDefault()}>View all requests ›</a>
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
  tone: 'green' | 'blue' | 'amber';
}> = ({ title, value, icon: Icon, tone }) => (
  <div className={`admin-metric-card tone-${tone}`}>
    <span className="admin-metric-icon" aria-hidden="true">
      <Icon size={20} strokeWidth={1.9} />
    </span>
    <div className="admin-metric-body">
      <span className="admin-metric-title">{title}</span>
      <h2 className="admin-metric-value">{value}</h2>
    </div>
    <span className="admin-metric-arrow">›</span>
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

const IncidentRow: React.FC<{ id: string; title: string; type: string; campus: string; severity: string; status: string; opened: string; reporter: string }> = ({ id, title, type, campus, severity, status, opened, reporter }) => {
  const getStatusClass = (st: string) => {
    switch(st) {
      case 'Investigating': return 'status-investigating';
      case 'In Progress': return 'status-inprogress';
      case 'Needs Review': return 'status-review';
      default: return '';
    }
  };

  return (
    <tr>
      <td className="cell-id">{id}</td>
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
      <td className="cell-action">•••</td>
    </tr>
  );
};

export default Admindashboard;

export const SlaConfigurationPage: React.FC = () => {
  const navigate = useNavigate();
  const [initialState] = useState(readSlaConfiguration);
  const [configuration, setConfiguration] = useState(initialState.configuration);
  const [storageError, setStorageError] = useState(initialState.error);
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');
  const [saveMessage, setSaveMessage] = useState('');

  const updateTimer = (priority: keyof SlaConfiguration['timers'], value: string) => {
    setConfiguration((current) => ({
      ...current,
      timers: { ...current.timers, [priority]: value },
    }));
  };

  const toggleWorkingDay = (day: string) => {
    setConfiguration((current) => ({
      ...current,
      workingDays: current.workingDays.includes(day)
        ? current.workingDays.filter((workingDay) => workingDay !== day)
        : ALL_DAYS.filter(
            (workingDay) =>
              workingDay === day || current.workingDays.includes(workingDay)
          ),
    }));
  };

  const addHoliday = () => {
    const name = holidayName.trim();
    if (!name || !holidayDate) return;
    setConfiguration((current) => ({
      ...current,
      holidays: [...current.holidays, { date: holidayDate, name }].sort((a, b) =>
        a.date.localeCompare(b.date)
      ),
    }));
    setHolidayName('');
    setHolidayDate('');
  };

  const saveConfiguration = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (configuration.workingDays.length === 0) {
      setStorageError('Select at least one working day.');
      return;
    }
    if (configuration.startTime >= configuration.endTime) {
      setStorageError('End time must be later than start time.');
      return;
    }
    try {
      saveSlaConfiguration(configuration);
      setStorageError('');
      setSaveMessage('SLA settings saved.');
    } catch {
      setStorageError('SLA settings could not be saved. Check browser storage and try again.');
      setSaveMessage('');
    }
  };

  const canAddHoliday =
    holidayName.trim().length > 0 &&
    holidayDate.length > 0 &&
    !configuration.holidays.some((holiday) => holiday.date === holidayDate);

  return (
    <main className="admin-main-content admin-sla-page">
      <header className="sla-page-header">
        <div className="nav-lead">
          <NavMenuButton />
          <div>
            <h1 className="admin-topbar-title">SLA Configuration</h1>
            <p>Set response targets, school working hours, and holidays.</p>
          </div>
        </div>
        <button className="admin-btn-secondary" onClick={() => navigate('/admin')}>
          Back to dashboard
        </button>
      </header>
      <section className="admin-section-card sla-configuration-card" aria-labelledby="sla-config-title">
        <h2 id="sla-config-title">Configure SLA Timers</h2>
        <form onSubmit={saveConfiguration}>
          <fieldset className="sla-settings-group">
            <legend>Response targets</legend>
          {(['P1', 'P2', 'P3', 'P4'] as const).map((priority) => (
              <label className="sla-inline-field" key={priority}>
                {priority} response time (hours)
                <input
                  type="number"
                  min="1"
                  required
                  value={configuration.timers[priority]}
                  onChange={(event) => updateTimer(priority, event.target.value)}
                />
              </label>
          ))}
          </fieldset>

          <fieldset className="sla-settings-group">
            <legend>School working hours</legend>
            <p className="sla-field-help">SLA time is counted only on selected days and within these hours.</p>
            <div className="sla-days-grid">
              {ALL_DAYS.map((day) => (
                <label key={day}>
                  <input
                    type="checkbox"
                    checked={configuration.workingDays.includes(day)}
                    onChange={() => toggleWorkingDay(day)}
                  />
                  {day}
                </label>
              ))}
            </div>
            <div className="sla-hours-grid">
              <label>
                Start time
                <input
                  type="time"
                  required
                  value={configuration.startTime}
                  onChange={(event) =>
                    setConfiguration({ ...configuration, startTime: event.target.value })
                  }
                />
              </label>
              <label>
                End time
                <input
                  type="time"
                  required
                  value={configuration.endTime}
                  onChange={(event) =>
                    setConfiguration({ ...configuration, endTime: event.target.value })
                  }
                />
              </label>
            </div>
            <p className="sla-timezone">
              Time zone: {configuration.timeZone} (East Africa Time, UTC+03:00)
            </p>
          </fieldset>

          <fieldset className="sla-settings-group">
            <legend>Holidays</legend>
            <p className="sla-field-help">Tickets are not measured against SLA targets on listed dates.</p>
            <div className="sla-holiday-entry">
              <label>
                Holiday name
                <input
                  type="text"
                  value={holidayName}
                  onChange={(event) => setHolidayName(event.target.value)}
                  placeholder="e.g. Independence Day"
                />
              </label>
              <label>
                Date
                <input
                  type="date"
                  value={holidayDate}
                  onChange={(event) => setHolidayDate(event.target.value)}
                />
              </label>
              <button type="button" className="admin-btn-secondary" disabled={!canAddHoliday} onClick={addHoliday}>
                Add holiday
              </button>
            </div>
            {holidayDate && configuration.holidays.some((holiday) => holiday.date === holidayDate) && (
              <p className="sla-field-error" role="alert">A holiday is already set for this date.</p>
            )}
            {configuration.holidays.length > 0 ? (
              <ul className="sla-holiday-list">
                {configuration.holidays.map((holiday) => (
                  <li key={holiday.date}>
                    <span>{holiday.name} — {holiday.date}</span>
                    <button
                      type="button"
                      className="sla-remove-holiday"
                      aria-label={`Remove ${holiday.name}`}
                      onClick={() =>
                        setConfiguration({
                          ...configuration,
                          holidays: configuration.holidays.filter(
                            (item) => item.date !== holiday.date
                          ),
                        })
                      }
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="sla-field-help">No holidays added.</p>
            )}
          </fieldset>

          {storageError && <p className="sla-field-error" role="alert">{storageError}</p>}
          {saveMessage && <p className="sla-save-message" role="status">{saveMessage}</p>}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
            <button type="submit" className="admin-btn-dark">Save settings</button>
          </div>
        </form>
      </section>
    </main>
  );
};