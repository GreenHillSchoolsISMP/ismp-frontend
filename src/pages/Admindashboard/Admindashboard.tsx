import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ismpLogo from '../../assets/logo7.jpg';
import { 
  Home, 
  LayoutDashboard, 
  GitPullRequest, 
  AlertTriangle, 
  Wrench, 
  FileText, 
  BarChart2, 
  BookOpen, 
  Users, 
  Clock, 
  Bell, 
  Settings as SettingsIcon,
  Search,
  SlidersHorizontal,
  Download,
  ChevronDown
} from 'lucide-react';
import './Admindashboard.css';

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
            <MetricCard title="Active Procurement" value="Shs 700k" />
          </div>
        </section>

        {/* ADMINISTRATIVE CONTROLS */}
        <section className="admin-controls-card">
          <div className="admin-controls-info">
            <h4>Administrative Controls</h4>
            <p>Tier 3 management and approval workflows</p>
          </div>
          <div className="admin-controls-actions">
            <button className="admin-btn-dark">Sign-off RCA</button>
            <button className="admin-btn-primary">Approve Procurement</button>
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
  const [timers, setTimers] = useState({ P1: '1', P2: '4', P3: '8', P4: '24' });

  if (!isOpen) return null;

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
        style={{ width: '100%', maxWidth: '420px', padding: '1.5rem', background: '#fff', borderRadius: '8px' }}
      >
        <h2 id="sla-config-title">Configure SLA Timers</h2>
        <p>Set response targets in hours for each priority.</p>
        <form onSubmit={(event) => { event.preventDefault(); onClose(); }}>
          {(['P1', 'P2', 'P3', 'P4'] as const).map((priority) => (
            <label key={priority} style={{ display: 'flex', justifyContent: 'space-between', margin: '0.75rem 0' }}>
              {priority} response time (hours)
              <input
                type="number"
                min="1"
                required
                value={timers[priority]}
                onChange={(event) => setTimers({ ...timers, [priority]: event.target.value })}
                style={{ width: '5rem' }}
              />
            </label>
          ))}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
            <button type="button" onClick={onClose}>Cancel</button>
            <button type="submit">Save</button>
          </div>
        </form>
      </section>
    </div>
  );
};