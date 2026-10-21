import React, { useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Droplets,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  Lock,
  Mail,
  Menu,
  Monitor,
  Search,
  Settings as SettingsIcon,
  Wrench,
  X,
} from 'lucide-react';
import ismpLogo from '../../assets/ISMPlog.jpeg';
import { INITIAL_INCIDENTS, OFFICERS } from './dashboardData';
import type {
  DashboardStats,
  IncidentAction,
  IncidentCategory,
  IncidentItem,
  IncidentPriority,
  IncidentStatus,
} from './types';
import './CampusLeadDashboard.css';

export const CampusLeadDashboard: React.FC = () => {
  const navigate = useNavigate();

  // State
  const [incidents, setIncidents] = useState<IncidentItem[]>(INITIAL_INCIDENTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<'All' | IncidentPriority>('All');
  const [dateFilter, setDateFilter] = useState<'Today' | 'Yesterday' | 'This Week' | 'All Time'>('Today');
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [showAllIncidents, setShowAllIncidents] = useState(false);

  // Active popovers / dropdowns
  const [activePriorityMenu, setActivePriorityMenu] = useState<string | null>(null);
  const [activeStatusMenu, setActiveStatusMenu] = useState<string | null>(null);
  const [activeAssignMenu, setActiveAssignMenu] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<IncidentItem | null>(null);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Show toast notification
  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  // Base stats (matching the screenshot: 142, 08, 2, 64)
  const initialCounts = useMemo(() => {
    return {
      resolved: INITIAL_INCIDENTS.filter((i) => i.status === 'Resolved').length,
      assigned: INITIAL_INCIDENTS.filter((i) => i.action.startsWith('Assigned')).length,
      escalated: INITIAL_INCIDENTS.filter((i) => i.status === 'Escalated').length,
    };
  }, []);

  const stats: DashboardStats = useMemo(() => {
    const currentResolved = incidents.filter((i) => i.status === 'Resolved').length;
    const currentAssigned = incidents.filter((i) => i.action.startsWith('Assigned')).length;
    const currentEscalated = incidents.filter((i) => i.status === 'Escalated').length;

    return {
      assigned: 142 + (currentAssigned - initialCounts.assigned),
      dueToday: 8,
      slaAtRisk: 2 + (currentEscalated - initialCounts.escalated),
      resolved: 64 + (currentResolved - initialCounts.resolved),
    };
  }, [incidents, initialCounts]);

  // Filtered incidents
  const filteredIncidents = useMemo(() => {
    let list = incidents;

    // Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (item) =>
          item.id.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q) ||
          item.type.toLowerCase().includes(q) ||
          item.owner.name.toLowerCase().includes(q) ||
          item.status.toLowerCase().includes(q) ||
          item.priority.toLowerCase().includes(q) ||
          (item.location && item.location.toLowerCase().includes(q))
      );
    }

    // Priority filter
    if (priorityFilter !== 'All') {
      list = list.filter((item) => item.priority === priorityFilter);
    }

    // Limit initial view to 5 rows as in the screenshot unless expanded
    if (!showAllIncidents && !searchQuery.trim() && priorityFilter === 'All') {
      return list.slice(0, 5);
    }

    return list;
  }, [incidents, searchQuery, priorityFilter, showAllIncidents]);

  // Update incident priority
  const handleSetPriority = (id: string, newPriority: IncidentPriority, event?: React.MouseEvent) => {
    event?.stopPropagation();
    setIncidents((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              priority: newPriority,
              history: [
                {
                  time: 'Just now',
                  action: `Priority updated to ${newPriority}`,
                  actor: 'Alex Rivers',
                },
                ...(item.history || []),
              ],
            }
          : item
      )
    );
    setActivePriorityMenu(null);
    triggerToast(`Incident ${id} priority changed to ${newPriority}`);
  };

  // Update incident status
  const handleSetStatus = (id: string, newStatus: IncidentStatus, event?: React.MouseEvent) => {
    event?.stopPropagation();
    setIncidents((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        let newAction: IncidentAction = item.action;
        if (newStatus === 'Resolved') newAction = 'Resolved';
        else if (newStatus === 'In progress' && item.action === 'start.') newAction = 'Assigned.';

        return {
          ...item,
          status: newStatus,
          action: newAction,
          history: [
            {
              time: 'Just now',
              action: `Status changed to ${newStatus}`,
              actor: 'Alex Rivers',
            },
            ...(item.history || []),
          ],
        };
      })
    );
    setActiveStatusMenu(null);
    triggerToast(`Incident ${id} status set to ${newStatus}`);
  };

  // Handle Action button clicks
  const handleActionClick = (item: IncidentItem, event: React.MouseEvent) => {
    event.stopPropagation();

    if (item.action === 'start.') {
      // Start incident: changes status to In progress, action to Assigned.
      handleSetStatus(item.id, 'In progress');
      triggerToast(`Started work on ${item.id}. Status: In progress.`);
    } else if (item.action === 'Unassigned') {
      // Open quick assignment
      setActiveAssignMenu(activeAssignMenu === item.id ? null : item.id);
    } else if (item.action === 'Resolved') {
      setSelectedIncident(item);
    } else {
      // 'Assigned.' or 'Assigned' -> toggle assign menu or show details
      setActiveAssignMenu(activeAssignMenu === item.id ? null : item.id);
    }
  };

  // Assign officer
  const handleAssignOfficer = (incidentId: string, officerKey: string) => {
    const officer = OFFICERS[officerKey];
    if (!officer) return;

    setIncidents((prev) =>
      prev.map((item) =>
        item.id === incidentId
          ? {
              ...item,
              owner: officer,
              action: 'Assigned.',
              history: [
                {
                  time: 'Just now',
                  action: `Assigned to ${officer.name}`,
                  actor: 'Alex Rivers',
                },
                ...(item.history || []),
              ],
            }
          : item
      )
    );
    setActiveAssignMenu(null);
    triggerToast(`Incident ${incidentId} assigned to ${officer.name}`);
  };

  // Render category icon
  const renderCategoryIcon = (category: IncidentCategory, title?: string) => {
    if (title && title.toLowerCase().includes('email')) {
      return <Mail size={15} className="lead-ticket-type__icon" />;
    }
    switch (category) {
      case 'IT / Systems':
        return <Monitor size={15} className="lead-ticket-type__icon" />;
      case 'Maintenance':
        return <Wrench size={15} className="lead-ticket-type__icon" />;
      case 'Facilities':
        return <Droplets size={15} className="lead-ticket-type__icon" />;
      case 'Security':
        return <Lock size={15} className="lead-ticket-type__icon" />;
      default:
        return <AlertTriangle size={15} className="lead-ticket-type__icon" />;
    }
  };

  return (
    <div className="lead-dashboard-page">
      {/* Outer title as seen in the mockup */}
      <h1 className="lead-dashboard-outer-title">campus Action Officer Dashboard</h1>

      {/* Main card container */}
      <div className="lead-dashboard-container">
        {/* Mobile menu toggle bar */}
        <div className="lead-mobile-bar">
          <button
            type="button"
            className="lead-mobile-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu size={20} />
            <span>Menu</span>
          </button>
          <span style={{ fontWeight: 600, fontSize: '13px' }}>ISMP Lead Portal</span>
        </div>

        {/* Sidebar backdrop for mobile */}
        {sidebarOpen && (
          <div
            className="lead-sidebar-backdrop"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        {/* Left Sidebar */}
        <aside className={`lead-sidebar ${sidebarOpen ? 'lead-sidebar--open' : ''}`}>
          {/* Brand / Logo */}
          <Link to="/" className="lead-sidebar__brand" aria-label="ISMP Home">
            <div className="lead-sidebar__logo-circle">
              <img src={ismpLogo} alt="ISMP" className="lead-sidebar__logo-img" />
            </div>
            <span className="lead-sidebar__brand-name">ISMP</span>
          </Link>

          {/* Navigation Links */}
          <nav className="lead-sidebar__nav" aria-label="Campus Lead Navigation">
            <button
              type="button"
              className="lead-sidebar__link lead-sidebar__link--active"
              onClick={() => {
                setPriorityFilter('All');
                setSearchQuery('');
                if (sidebarOpen) setSidebarOpen(false);
              }}
            >
              <span className="lead-sidebar__icon">
                <LayoutGrid size={18} />
              </span>
              <span>Dashboard</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/requests')}
            >
              <span className="lead-sidebar__icon">
                <FileText size={18} />
              </span>
              <span>My Requests</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/report-incident')}
            >
              <span className="lead-sidebar__icon">
                <AlertTriangle size={18} />
              </span>
              <span>Incidents</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/service-request')}
            >
              <span className="lead-sidebar__icon">
                <Wrench size={18} />
              </span>
              <span>Service Request</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/notifications')}
            >
              <span className="lead-sidebar__icon">
                <Bell size={18} />
              </span>
              <span>Notifications</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/faqs')}
            >
              <span className="lead-sidebar__icon">
                <BookOpen size={18} />
              </span>
              <span>Knowledge Base</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => {
                setShowAllIncidents(true);
                setPriorityFilter('All');
                triggerToast('Viewing all department tickets');
                if (sidebarOpen) setSidebarOpen(false);
              }}
            >
              <span className="lead-sidebar__icon">
                <FileSpreadsheet size={18} />
              </span>
              <span>Department Tickets</span>
            </button>

            <button
              type="button"
              className="lead-sidebar__link"
              onClick={() => navigate('/settings')}
            >
              <span className="lead-sidebar__icon">
                <SettingsIcon size={18} />
              </span>
              <span>Settings</span>
            </button>
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="lead-main">
          {/* Header */}
          <header className="lead-header">
            <h2 className="lead-header__title">Campus Lead Dashboard</h2>

            <div className="lead-header__right">
              {/* Search bar */}
              <div className="lead-search">
                <Search size={16} className="lead-search__icon" />
                <input
                  type="text"
                  placeholder="Search tickets, assets..."
                  className="lead-search__input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery && (
                  <button
                    type="button"
                    className="lead-search__clear"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Notification Button */}
              <button
                type="button"
                className="lead-notif-btn"
                aria-label="View notifications"
                onClick={() => setNotifOpen(!notifOpen)}
              >
                <Bell size={18} />
                <span className="lead-notif-badge" />
              </button>

              {/* Notifications Popover */}
              {notifOpen && (
                <div className="lead-notif-popover">
                  <div className="lead-notif-popover__head">
                    <span className="lead-notif-popover__title">Notifications</span>
                    <button
                      type="button"
                      className="lead-notif-popover__clear"
                      onClick={() => setNotifOpen(false)}
                    >
                      Close
                    </button>
                  </div>
                  <div className="lead-notif-popover__list">
                    <div className="lead-notif-popover__item">
                      <strong>INC-4818: SLA at risk</strong>
                      <span>Water leak in Block B is approaching overdue status.</span>
                    </div>
                    <div className="lead-notif-popover__item">
                      <strong>INC-4821: New Ticket</strong>
                      <span>Gate malfunction reported at Main Gate 1.</span>
                    </div>
                    <div className="lead-notif-popover__item">
                      <strong>Resolved INC-4817</strong>
                      <span>Rock T. resolved Access card malfunction.</span>
                    </div>
                  </div>
                </div>
              )}

              {/* User Profile */}
              <div
                className="lead-user"
                onClick={() => navigate('/profile')}
                role="button"
                tabIndex={0}
                aria-label="Open profile"
              >
                <div className="lead-user__avatar">AR</div>
                <div className="lead-user__info">
                  <span className="lead-user__name">Alex Rivers</span>
                  <span className="lead-user__role">Lead Operation</span>
                </div>
              </div>
            </div>
          </header>

          {/* 4 KPI Metric Cards */}
          <section className="lead-stats-grid" aria-label="Key Performance Indicators">
            {/* Card 1: Assigned */}
            <div className="lead-stat-card">
              <div className="lead-stat-card__icon-box lead-stat-card__icon-box--assigned">
                <LayoutGrid size={24} />
              </div>
              <div className="lead-stat-card__content">
                <span className="lead-stat-card__label">Assigned</span>
                <span className="lead-stat-card__value">{stats.assigned}</span>
              </div>
            </div>

            {/* Card 2: Due Today */}
            <div className="lead-stat-card">
              <div className="lead-stat-card__icon-box lead-stat-card__icon-box--due">
                <AlertCircle size={24} />
              </div>
              <div className="lead-stat-card__content">
                <span className="lead-stat-card__label">Due Today</span>
                <span className="lead-stat-card__value">
                  {stats.dueToday < 10 ? `0${stats.dueToday}` : stats.dueToday}
                </span>
              </div>
            </div>

            {/* Card 3: SLA at risk */}
            <div className="lead-stat-card">
              <div className="lead-stat-card__icon-box lead-stat-card__icon-box--sla">
                <Clock size={24} />
              </div>
              <div className="lead-stat-card__content">
                <span className="lead-stat-card__label">SLA at risk</span>
                <span className="lead-stat-card__value">{stats.slaAtRisk}</span>
              </div>
            </div>

            {/* Card 4: Ressolved */}
            <div className="lead-stat-card">
              <div className="lead-stat-card__icon-box lead-stat-card__icon-box--resolved">
                <CheckCircle2 size={24} />
              </div>
              <div className="lead-stat-card__content">
                <span className="lead-stat-card__label">Ressolved</span>
                <span className="lead-stat-card__value">{stats.resolved}</span>
              </div>
            </div>
          </section>

          {/* Recent Incidents Card */}
          <section className="lead-table-card" aria-labelledby="recent-incidents-heading">
            <div className="lead-table-header">
              <h3 id="recent-incidents-heading" className="lead-table-title">
                Recent Incidents
              </h3>

              <div className="lead-table-actions">
                {/* Priority filter buttons: All, P1, P2, P3, P4 */}
                <div className="lead-filter-tabs" role="tablist" aria-label="Filter incidents by priority">
                  {(['All', 'P1', 'P2', 'P3', 'P4'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={priorityFilter === p}
                      className={`lead-filter-tab ${
                        priorityFilter === p ? 'lead-filter-tab--active' : ''
                      }`}
                      onClick={() => setPriorityFilter(p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                {/* Date dropdown */}
                <div className="lead-date-dropdown">
                  <button
                    type="button"
                    className="lead-date-btn"
                    onClick={() => setDateDropdownOpen(!dateDropdownOpen)}
                    aria-expanded={dateDropdownOpen}
                  >
                    <Calendar size={14} />
                    <span>{dateFilter}</span>
                    <ChevronDown size={14} />
                  </button>

                  {dateDropdownOpen && (
                    <div className="lead-date-menu">
                      {(['Today', 'Yesterday', 'This Week', 'All Time'] as const).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          className={`lead-date-menu-item ${
                            dateFilter === opt ? 'lead-date-menu-item--active' : ''
                          }`}
                          onClick={() => {
                            setDateFilter(opt);
                            setDateDropdownOpen(false);
                            triggerToast(`Date filter set to ${opt}`);
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="lead-table-wrapper">
              <table className="lead-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>SLA</th>
                    <th>Owner</th>
                    <th style={{ textAlign: 'right', paddingRight: '20px' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredIncidents.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="lead-table-empty">
                        <p>No incidents match the current filter or search criteria.</p>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery('');
                            setPriorityFilter('All');
                          }}
                        >
                          Reset Filters
                        </button>
                      </td>
                    </tr>
                  ) : (
                    filteredIncidents.map((incident) => (
                      <tr key={incident.id}>
                        {/* ID */}
                        <td>
                          <button
                            type="button"
                            className="lead-ticket-id"
                            onClick={() => setSelectedIncident(incident)}
                            title="Click to view details"
                          >
                            {incident.id}
                          </button>
                        </td>

                        {/* Title */}
                        <td>
                          <span
                            className="lead-ticket-title"
                            title={incident.title}
                            onClick={() => setSelectedIncident(incident)}
                            style={{ cursor: 'pointer' }}
                          >
                            {incident.title}
                          </span>
                        </td>

                        {/* Type */}
                        <td>
                          <span className="lead-ticket-type">
                            {renderCategoryIcon(incident.type, incident.title)}
                            <span>{incident.type}</span>
                          </span>
                        </td>

                        {/* Priority with inline dropdown */}
                        <td style={{ position: 'relative' }}>
                          <button
                            type="button"
                            className={`lead-priority-badge lead-priority-badge--${incident.priority}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActivePriorityMenu(
                                activePriorityMenu === incident.id ? null : incident.id
                              );
                              setActiveStatusMenu(null);
                              setActiveAssignMenu(null);
                            }}
                            title="Click to change priority"
                          >
                            <span>{incident.priority}</span>
                            <ChevronDown size={11} />
                          </button>

                          {activePriorityMenu === incident.id && (
                            <div className="lead-dropdown-menu">
                              {(['P1', 'P2', 'P3', 'P4'] as IncidentPriority[]).map((p) => (
                                <button
                                  key={p}
                                  type="button"
                                  className="lead-dropdown-item"
                                  onClick={(e) => handleSetPriority(incident.id, p, e)}
                                >
                                  <span
                                    className={`lead-priority-badge lead-priority-badge--${p}`}
                                    style={{ padding: '2px 6px' }}
                                  >
                                    {p}
                                  </span>
                                  {p === incident.priority && <Check size={14} style={{ marginLeft: 'auto', color: '#2563eb' }} />}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* Status with inline dropdown */}
                        <td style={{ position: 'relative' }}>
                          <button
                            type="button"
                            className={`lead-status-badge lead-status-badge--${incident.status.replace(
                              /\s+/g,
                              '-'
                            )}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveStatusMenu(
                                activeStatusMenu === incident.id ? null : incident.id
                              );
                              setActivePriorityMenu(null);
                              setActiveAssignMenu(null);
                            }}
                            title="Click to change status"
                          >
                            <span>{incident.status}</span>
                            <ChevronDown size={11} />
                          </button>

                          {activeStatusMenu === incident.id && (
                            <div className="lead-dropdown-menu">
                              {(['In progress', 'Pending', 'Escalated', 'Resolved'] as IncidentStatus[]).map(
                                (s) => (
                                  <button
                                    key={s}
                                    type="button"
                                    className="lead-dropdown-item"
                                    onClick={(e) => handleSetStatus(incident.id, s, e)}
                                  >
                                    <span
                                      className={`lead-status-badge lead-status-badge--${s.replace(
                                        /\s+/g,
                                        '-'
                                      )}`}
                                      style={{ padding: '2px 8px', fontSize: '11px' }}
                                    >
                                      {s}
                                    </span>
                                    {s === incident.status && (
                                      <Check
                                        size={14}
                                        style={{ marginLeft: 'auto', color: '#2563eb' }}
                                      />
                                    )}
                                  </button>
                                )
                              )}
                            </div>
                          )}
                        </td>

                        {/* SLA */}
                        <td>
                          <span className="lead-sla-text">{incident.sla}</span>
                        </td>

                        {/* Owner with avatar and online dot */}
                        <td style={{ position: 'relative' }}>
                          <div
                            className="lead-owner"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveAssignMenu(
                                activeAssignMenu === incident.id ? null : incident.id
                              );
                              setActivePriorityMenu(null);
                              setActiveStatusMenu(null);
                            }}
                            style={{ cursor: 'pointer' }}
                            title="Click to reassign"
                          >
                            <div className="lead-owner__avatar-wrap">
                              {incident.owner.avatar ? (
                                <img
                                  src={incident.owner.avatar}
                                  alt={incident.owner.name}
                                  className="lead-owner__avatar"
                                  onError={(e) => {
                                    // fallback if image fails
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="lead-owner__fallback">
                                  {incident.owner.name.substring(0, 2).toUpperCase()}
                                </div>
                              )}
                              {incident.owner.online && <span className="lead-owner__dot" />}
                            </div>
                            <span className="lead-owner__name">{incident.owner.name}</span>
                          </div>

                          {/* Reassign dropdown */}
                          {activeAssignMenu === incident.id && (
                            <div className="lead-dropdown-menu" style={{ minWidth: '180px' }}>
                              <div
                                style={{
                                  fontSize: '11px',
                                  fontWeight: 600,
                                  color: '#64748b',
                                  padding: '4px 8px',
                                }}
                              >
                                Assign To Officer
                              </div>
                              {Object.entries(OFFICERS).map(([key, officer]) => (
                                <button
                                  key={key}
                                  type="button"
                                  className="lead-dropdown-item"
                                  onClick={() => handleAssignOfficer(incident.id, key)}
                                >
                                  <span
                                    style={{
                                      width: 20,
                                      height: 20,
                                      borderRadius: '50%',
                                      backgroundColor: '#e2e8f0',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      fontSize: '10px',
                                    }}
                                  >
                                    {officer.name.substring(0, 2)}
                                  </span>
                                  <span>{officer.name}</span>
                                  {officer.name === incident.owner.name && (
                                    <Check size={14} style={{ marginLeft: 'auto', color: '#2563eb' }} />
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </td>

                        {/* Action button */}
                        <td style={{ textAlign: 'right', paddingRight: '20px' }}>
                          <button
                            type="button"
                            className={`lead-action-btn ${
                              incident.action === 'Assigned.' || incident.action === 'Assigned'
                                ? 'lead-action-btn--assigned'
                                : incident.action === 'start.'
                                ? 'lead-action-btn--start'
                                : incident.action === 'Unassigned'
                                ? 'lead-action-btn--unassigned'
                                : 'lead-action-btn--resolved'
                            }`}
                            onClick={(e) => handleActionClick(incident, e)}
                          >
                            {incident.action}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Table Footer */}
            <div className="lead-table-footer">
              <button
                type="button"
                className="lead-view-all-link"
                onClick={() => {
                  setShowAllIncidents(!showAllIncidents);
                  triggerToast(
                    showAllIncidents ? 'Showing recent 5 incidents' : 'Showing all incidents'
                  );
                }}
              >
                <span>{showAllIncidents ? 'Show fewer incidents' : 'View all incidents'}</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* Ticket Details Modal */}
      {selectedIncident && (
        <div
          className="lead-modal-backdrop"
          onClick={() => setSelectedIncident(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="lead-modal" onClick={(e) => e.stopPropagation()}>
            <div className="lead-modal__header">
              <div className="lead-modal__header-left">
                <div className="lead-modal__badges">
                  <span className="lead-modal__id">{selectedIncident.id}</span>
                  <span
                    className={`lead-priority-badge lead-priority-badge--${selectedIncident.priority}`}
                  >
                    {selectedIncident.priority}
                  </span>
                  <span
                    className={`lead-status-badge lead-status-badge--${selectedIncident.status.replace(
                      /\s+/g,
                      '-'
                    )}`}
                  >
                    {selectedIncident.status}
                  </span>
                </div>
                <h3 className="lead-modal__title">{selectedIncident.title}</h3>
              </div>
              <button
                type="button"
                className="lead-modal__close"
                onClick={() => setSelectedIncident(null)}
                aria-label="Close dialog"
              >
                <X size={20} />
              </button>
            </div>

            <div className="lead-modal__body">
              <div className="lead-modal__grid">
                <div className="lead-modal__field">
                  <label>Department / Type</label>
                  <span>{selectedIncident.type}</span>
                </div>
                <div className="lead-modal__field">
                  <label>Assigned Lead</label>
                  <span>{selectedIncident.owner.name} ({selectedIncident.owner.role || 'Officer'})</span>
                </div>
                <div className="lead-modal__field">
                  <label>Location</label>
                  <span>{selectedIncident.location || 'GreenHill Main Campus'}</span>
                </div>
                <div className="lead-modal__field">
                  <label>SLA Due Window</label>
                  <span>{selectedIncident.dueTime || 'Standard 4h window'}</span>
                </div>
              </div>

              <div className="lead-modal__desc">
                <label>Issue Description</label>
                <p>{selectedIncident.description || 'No additional description provided.'}</p>
              </div>

              {selectedIncident.history && selectedIncident.history.length > 0 && (
                <div className="lead-modal__timeline">
                  <span className="lead-modal__timeline-title">Audit Log & Timeline</span>
                  {selectedIncident.history.map((h, idx) => (
                    <div key={idx} className="lead-modal__timeline-item">
                      <span className="lead-modal__timeline-time">{h.time}</span>
                      <span className="lead-modal__timeline-action">
                        {h.action} · <em>{h.actor}</em>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lead-modal__footer">
              <button
                type="button"
                className="lead-modal__btn lead-modal__btn--secondary"
                onClick={() => setSelectedIncident(null)}
              >
                Close
              </button>
              {selectedIncident.status !== 'Resolved' && (
                <button
                  type="button"
                  className="lead-modal__btn lead-modal__btn--primary"
                  onClick={() => {
                    handleSetStatus(selectedIncident.id, 'Resolved');
                    setSelectedIncident(null);
                  }}
                >
                  Mark as Resolved
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <div className="lead-toast" role="status">
          <Check size={16} style={{ color: '#10b981' }} />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default CampusLeadDashboard;
