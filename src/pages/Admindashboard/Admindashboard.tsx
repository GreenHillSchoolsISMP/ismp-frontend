import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart2,
  Bell,
  BookOpen,
  ChevronDown,
  Clock,
  Download,
  FileText,
  GitPullRequest,
  Home,
  LayoutDashboard,
  Search,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Users,
  Wrench,
} from 'lucide-react';
import ismpLogo from '../../assets/ISMPlog.jpeg';
import './Admindashboard.css';

const SLA_STORAGE_KEY = 'ismp.sla-configuration.v1';
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const ALL_DAYS = [...WEEKDAYS, 'Saturday', 'Sunday'];

type Holiday = { date: string; name: string };
type SlaConfiguration = {
  timers: Record<'P1' | 'P2' | 'P3' | 'P4', string>;
  workingDays: string[];
  startTime: string;
  endTime: string;
  timeZone: string;
  holidays: Holiday[];
};

const DEFAULT_SLA_CONFIGURATION: SlaConfiguration = {
  timers: { P1: '1', P2: '4', P3: '8', P4: '24' },
  workingDays: WEEKDAYS,
  startTime: '08:00',
  endTime: '17:00',
  timeZone: 'Africa/Kampala',
  holidays: [],
};

const isSlaConfiguration = (value: unknown): value is SlaConfiguration => {
  if (!value || typeof value !== 'object') return false;
  const config = value as Partial<SlaConfiguration>;
  return Boolean(
    config.timers &&
      ['P1', 'P2', 'P3', 'P4'].every(
        (priority) =>
          typeof config.timers?.[priority as keyof SlaConfiguration['timers']] ===
          'string'
      ) &&
      Array.isArray(config.workingDays) &&
      config.workingDays.every(
        (day) => typeof day === 'string' && ALL_DAYS.includes(day)
      ) &&
      typeof config.startTime === 'string' &&
      typeof config.endTime === 'string' &&
      config.timeZone === 'Africa/Kampala' &&
      Array.isArray(config.holidays) &&
      config.holidays.every(
        (holiday) =>
          holiday &&
          typeof holiday.date === 'string' &&
          typeof holiday.name === 'string'
      )
  );
};

const readSlaConfiguration = (): { configuration: SlaConfiguration; error: string } => {
  try {
    const saved = window.localStorage.getItem(SLA_STORAGE_KEY);
    if (!saved) return { configuration: DEFAULT_SLA_CONFIGURATION, error: '' };
    const parsed: unknown = JSON.parse(saved);
    if (!isSlaConfiguration(parsed)) {
      return {
        configuration: DEFAULT_SLA_CONFIGURATION,
        error: 'Saved SLA settings are invalid. Review and save the settings again.',
      };
    }
    return { configuration: parsed, error: '' };
  } catch {
    return {
      configuration: DEFAULT_SLA_CONFIGURATION,
      error: 'Saved SLA settings could not be read. Review and save the settings again.',
    };
  }
};

export const Admindashboard: React.FC = () => {
  const navigate = useNavigate();
  const [incidentFilter, setIncidentFilter] = useState('All');
  const [serviceFilter, setServiceFilter] = useState('All');
  const [isSlaModalOpen, setIsSlaModalOpen] = useState(false);

  return (
    <div className="admin-dashboard-wrapper">
      
      {/* SIDEBAR */}
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand">
          <div 
            className="admin-brand-logo" 
            style={{
              background: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img 
              src={ismpLogo} 
              alt="ISMP Logo" 
              style={{
                width: '38px',
                height: '38px',
                objectFit: 'cover',
                borderRadius: '8px'
              }} 
            />
          </div>
          <span className="admin-brand-title">ISMP</span>
        </div>

        <nav className="admin-sidebar-nav">
          <button onClick={() => navigate('/')} className="admin-nav-link">
            <Home size={18} /> HOME
          </button>
          <button onClick={() => navigate('/admin')} className="admin-nav-link active">
            <LayoutDashboard size={18} /> Dashboard
          </button>
          <button onClick={() => navigate('/change-ticket-priority')} className="admin-nav-link">
            <GitPullRequest size={18} /> Change ticket priority
          </button>
          <button onClick={() => navigate('/incidents')} className="admin-nav-link">
            <AlertTriangle size={18} /> Incidents
          </button>
          <button onClick={() => navigate('/request-service')} className="admin-nav-link">
            <Wrench size={18} /> Service Request
          </button>
          <button onClick={() => navigate('/requests')} className="admin-nav-link">
            <FileText size={18} /> My Requests
          </button>
          <button onClick={() => navigate('/reports')} className="admin-nav-link">
            <BarChart2 size={18} /> Reports
          </button>
          <button onClick={() => navigate('/faqs')} className="admin-nav-link">
            <BookOpen size={18} /> Knowledge Base
          </button>
          <button onClick={() => navigate('/team')} className="admin-nav-link">
            <Users size={18} /> Team
          </button>
          <button onClick={() => navigate('/sla-escalations')} className="admin-nav-link">
            <Clock size={18} /> SLA Escalations
          </button>
          <button onClick={() => navigate('/notifications')} className="admin-nav-link">
            <Bell size={18} /> Notifications
          </button>
          <button onClick={() => navigate('/settings')} className="admin-nav-link">
            <SettingsIcon size={18} /> Settings
          </button>
        </nav>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="admin-main-content">
        
        {/* TOP BAR */}
        <header className="admin-topbar">
          <h1 className="admin-topbar-title">ISMP Admin Dashboard</h1>
          <div className="admin-topbar-right">
            <Bell size={18} className="admin-topbar-bell" onClick={() => navigate('/notifications')} />
            <div className="admin-user-pill">
              <span className="admin-user-name">John P</span>
              <span className="admin-user-role">System Admin</span>
              <div className="admin-user-avatar">JP</div>
              <ChevronDown size={14} className="admin-user-chevron" />
            </div>
          </div>
        </header>

        {/* EXECUTIVE OVERVIEW SECTION */}
        <section className="admin-section-card">
          <div className="admin-section-header">
            <h3>Executive Overview</h3>
            <div className="admin-overview-actions">
              <div className="admin-search-box">
                <Search size={14} />
                <input type="text" placeholder="Search incidents, services, or anything..." />
              </div>
              <button className="admin-btn-secondary" onClick={() => setIsSlaModalOpen(true)}>
                <SlidersHorizontal size={14} /> Configure SLA Timers
              </button>
              <button className="admin-btn-secondary">
                <Download size={14} /> Export Report
              </button>
            </div>
          </div>

          <div className="admin-metrics-grid">
            <MetricCard title="Cross-Campus Uptime" value="99.94%" />
            <MetricCard title="SLA Compliance Rate" value="94.2%" />
            <MetricCard title="Pending RCA Sign-offs" value="12" />
          </div>
        </section>

        {/* ADMINISTRATIVE CONTROLS */}
        <section className="admin-controls-card">
          <div className="admin-controls-info">
            <h4>Administrative Controls</h4>
            <p>Tier 3 management controls</p>
          </div>
          <div className="admin-controls-actions">
            <button className="admin-btn-dark">Sign-off RCA</button>
            <button className="admin-btn-secondary"><SlidersHorizontal size={14} /> All Filters</button>
          </div>
        </section>

        {/* RECENT INCIDENTS TABLE */}
        <section className="admin-table-card">
          <div className="admin-table-header">
            <h3>Recent Incidents</h3>
            <FilterPills active={incidentFilter} onChange={setIncidentFilter} />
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
                  <th>Owner</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <IncidentRow id="INC-4821" title="Gate malfunction at main entrance" type="Maintenance" campus="Kibuli Campus" severity="P1" status="Investigating" opened="2h ago" owner="John M." />
                <IncidentRow id="INC-4820" title="Classroom projector not working" type="IT / Systems" campus="Bwaise Campus" severity="P2" status="In Progress" opened="3h ago" owner="Brian S." />
                <IncidentRow id="INC-4819" title="Email delivery issue (external)" type="IT / Systems" campus="Int'l Campus" severity="P2" status="Investigating" opened="5h ago" owner="Sharon M." />
                <IncidentRow id="INC-4818" title="Water leak in Block B" type="Facilities" campus="Kibuli Campus" severity="P3" status="Needs Review" opened="6h ago" owner="Belise R." />
                <IncidentRow id="INC-4817" title="Access card not working" type="Security" campus="Bwaise Campus" severity="P3" status="Needs Review" opened="8h ago" owner="Rock T." />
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
            <FilterPills active={serviceFilter} onChange={setServiceFilter} />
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
                  <th>Owner</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                <IncidentRow id="SER-4821" title="Periodic maintainance of PC's" type="Maintenance" campus="Main Campus" severity="P1" status="Investigating" opened="2h ago" owner="Arthur M." />
                <IncidentRow id="SER-4820" title="Classroom projector not working" type="IT / Systems" campus="Main Campus" severity="P2" status="In Progress" opened="3h ago" owner="Linda S." />
              </tbody>
            </table>
          </div>

          <div className="admin-table-footer">
            <a href="#all" onClick={(e) => e.preventDefault()}>View all requests ›</a>
          </div>
        </section>

      </main>

      {/* SLA CONFIGURATION MODAL */}
      <SlaConfigModal isOpen={isSlaModalOpen} onClose={() => setIsSlaModalOpen(false)} />
    </div>
  );
};

/* REUSABLE SUB-COMPONENTS */

const MetricCard: React.FC<{ title: string; value: string }> = ({ title, value }) => (
  <div className="admin-metric-card">
    <div className="admin-metric-top">
      <span className="admin-metric-title">{title}</span>
      <span className="admin-metric-arrow">›</span>
    </div>
    <div className="admin-metric-value-row">
      <h2 className="admin-metric-value">{value}</h2>
    </div>
  </div>
);

const FilterPills: React.FC<{ active: string; onChange: (val: string) => void }> = ({ active, onChange }) => (
  <div className="admin-filter-pills">
    {['All', 'P1', 'P2', 'P3', 'P4'].map((item) => (
      <button 
        key={item} 
        onClick={() => onChange(item)}
        className={`admin-pill-btn ${active === item ? 'active' : ''}`}
      >
        {item}
      </button>
    ))}
    <button className="admin-pill-btn dropdown-pill">
      Today ▾
    </button>
  </div>
);

const IncidentRow: React.FC<{ id: string; title: string; type: string; campus: string; severity: string; status: string; opened: string; owner: string }> = ({ id, title, type, campus, severity, status, opened, owner }) => {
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
        <div className="owner-avatar-sm">{owner[0]}</div>
        {owner}
      </td>
      <td className="cell-action">•••</td>
    </tr>
  );
};

export default Admindashboard;

const SlaConfigModal: React.FC<{ isOpen: boolean; onClose: () => void }> = ({ isOpen, onClose }) => {
  const [configuration, setConfiguration] = useState(DEFAULT_SLA_CONFIGURATION);
  const [storageError, setStorageError] = useState('');
  const [holidayName, setHolidayName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const savedState = readSlaConfiguration();
    setConfiguration(savedState.configuration);
    setStorageError(savedState.error);
    setHolidayName('');
    setHolidayDate('');
  }, [isOpen]);

  if (!isOpen) return null;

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
      window.localStorage.setItem(SLA_STORAGE_KEY, JSON.stringify(configuration));
      setStorageError('');
      onClose();
    } catch {
      setStorageError('SLA settings could not be saved. Check browser storage and try again.');
    }
  };

  const canAddHoliday =
    holidayName.trim().length > 0 &&
    holidayDate.length > 0 &&
    !configuration.holidays.some((holiday) => holiday.date === holidayDate);

  return (
    <div
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '1rem',
        background: 'rgba(0, 0, 0, 0.5)',
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sla-config-title"
        style={{ width: '100%', maxWidth: '560px', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', background: '#fff', borderRadius: '8px' }}
      >
        <h2 id="sla-config-title">Configure SLA Timers</h2>
        <p>Set response targets, school working hours, and holidays.</p>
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
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
            <button type="button" className="admin-btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="admin-btn-dark">Save settings</button>
          </div>
        </form>
      </section>
    </div>
  );
};