import React, { useState } from 'react';
import { CheckCircle2, Clock, Timer, Ticket } from 'lucide-react';
import { ActionBanner } from '../../components/ActionBanner';
import { ActiveIncidentTable } from '../../components/ActiveIncidentTable';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MetricCard } from '../../components/metricCard';
import { RecentTicketsTable } from '../../components/RecentTicketsTable';
import { ToastStack } from '../../components/ToastStack';
import { INITIAL_INCIDENTS, RECENT_TICKETS, TECHNICIANS } from '../../data/mockData';
import { useToasts } from '../../hooks/useToasts';
import './supervisorDashboard.css';

export const SupervisorDashboard: React.FC = () => {
  const [incidents, setIncidents] = useState(INITIAL_INCIDENTS);
  const [tickets, setTickets] = useState(RECENT_TICKETS);
  const { toasts, pushToast } = useToasts();
  const [viewingIncidentId, setViewingIncidentId] = useState<string | null>(null);
  const [viewingTicketId, setViewingTicketId] = useState<string | null>(null);

  const viewingIncident = incidents.find((incident) => incident.id === viewingIncidentId) ?? null;
  const viewingTicket = tickets.find((ticket) => ticket.id === viewingTicketId) ?? null;

  return (
    <DashboardLayout
      onSearch={(value) => value && pushToast(`Searching: ${value}`, 'info')}
      onOpenNotifications={() => pushToast('3 new escalations', 'warning')}
    >
      <div className="gh-section-head">
        <h2>Executive Overview</h2>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="gh-btn-outline" onClick={() => pushToast('Configure SLA timers', 'info')}>
            ⚙ Configure SLA Timers
          </button>
          <button className="gh-btn-outline" onClick={() => pushToast('Campus report exported', 'success')}>
            📄 Export Report
          </button>
        </div>
      </div>

      <div className="gh-metrics">
        <MetricCard
          title="Active Tickets"
          value={142}
          trend="12% vs last week"
          trendType="up"
          icon={Ticket}
          tone="blue"
        />
        <MetricCard
          title="SLA Breached"
          value={8}
          trend="2% vs last week"
          trendType="down"
          icon={Timer}
          tone="rose"
        />
        <MetricCard
          title="SLA At Risk"
          value={2}
          trend="1% vs last week"
          trendType="down"
          icon={Clock}
          tone="amber"
        />
        <MetricCard
          title="Resolved Today"
          value={64}
          trend="12% vs last week"
          trendType="up"
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <ActionBanner
        onAssign={() => pushToast('Open Assign Technician dialog', 'info')}
        onEscalate={() => pushToast('Open SLA Escalation queue', 'warning')}
        onFilter={() => pushToast('Open filter panel', 'info')}
      />

      <ActiveIncidentTable
        incidents={incidents}
        technicians={TECHNICIANS}
        onReassign={(id, technicianId) => {
          const technician = TECHNICIANS.find((tech) => tech.id === technicianId);
          setIncidents((prev) => prev.map((item) => (item.id === id ? { ...item, assigneeId: technicianId } : item)));
          pushToast(`${id} reassigned to ${technician?.name}`, 'success');
        }}
        onChangePriority={(id, priority) => {
          setIncidents((prev) => prev.map((item) => (item.id === id ? { ...item, priority } : item)));
          pushToast(`${id} priority set to ${priority}`, 'info');
        }}
        onApproveExpenditure={(id) => pushToast(`Expenditure approved for ${id}`, 'success')}
        onEscalate={(id) => {
          setIncidents((prev) => prev.map((item) => (item.id === id ? { ...item, sla: 'Breached' } : item)));
          pushToast(`${id} escalated to Tier 3`, 'warning');
        }}
        onView={setViewingIncidentId}
      />

      <RecentTicketsTable
        tickets={tickets}
        technicians={TECHNICIANS}
        onAssign={(id, technicianId) => {
          const technician = TECHNICIANS.find((tech) => tech.id === technicianId);
          setTickets((prev) => prev.map((item) => (item.id === id ? { ...item, assigneeId: technicianId } : item)));
          pushToast(`${id} assigned to ${technician?.name}`, 'success');
        }}
        onView={setViewingTicketId}
        onEscalate={(id) => {
          setTickets((prev) => prev.map((item) => (item.id === id ? { ...item, escalated: true } : item)));
          pushToast(`${id} escalated to Tier 3`, 'warning');
        }}
        onChangePriority={(id, priority) => {
          setTickets((prev) => prev.map((item) => (item.id === id ? { ...item, priority } : item)));
          pushToast(`${id} priority set to ${priority}`, 'info');
        }}
      />

      {viewingIncident && (
        <div className="gh-modal-overlay" onClick={() => setViewingIncidentId(null)} data-testid="incident-modal">
          <div
            className="gh-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Incident ${viewingIncident.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gh-modal-head">
              <div>
                <span className="gh-modal-eyebrow">Incident</span>
                <h3>{viewingIncident.id}</h3>
              </div>
              <button className="gh-modal-close" onClick={() => setViewingIncidentId(null)} aria-label="Close">
                ✕
              </button>
            </div>

            <p className="gh-modal-title">{viewingIncident.title}</p>

            <dl className="gh-modal-grid">
              <div>
                <dt>Department</dt>
                <dd>{viewingIncident.department}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <span className={`gh-badge ${viewingIncident.priority.toLowerCase()}`}>
                    {viewingIncident.priority}
                  </span>
                </dd>
              </div>
              <div>
                <dt>SLA</dt>
                <dd>
                  <span className={`gh-sla ${viewingIncident.sla.toLowerCase().replace(' ', '-')}`}>
                    {viewingIncident.sla}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Opened</dt>
                <dd>{viewingIncident.opened}</dd>
              </div>
              <div>
                <dt>Assignee</dt>
                <dd>
                  {TECHNICIANS.find((tech) => tech.id === viewingIncident.assigneeId)?.name ?? 'Unassigned'}
                </dd>
              </div>
            </dl>

            <div className="gh-modal-foot">
              <button className="gh-btn-outline" onClick={() => setViewingIncidentId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {viewingTicket && (
        <div className="gh-modal-overlay" onClick={() => setViewingTicketId(null)} data-testid="ticket-modal">
          <div
            className="gh-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Ticket ${viewingTicket.id}`}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="gh-modal-head">
              <div>
                <span className="gh-modal-eyebrow">Recent Ticket</span>
                <h3>{viewingTicket.id}</h3>
              </div>
              <button className="gh-modal-close" onClick={() => setViewingTicketId(null)} aria-label="Close">
                ✕
              </button>
            </div>

            <p className="gh-modal-title">{viewingTicket.title}</p>

            <dl className="gh-modal-grid">
              <div>
                <dt>Department</dt>
                <dd>{viewingTicket.department}</dd>
              </div>
              <div>
                <dt>Campus</dt>
                <dd>{viewingTicket.campus}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <span className={`gh-badge ${viewingTicket.priority.toLowerCase()}`}>{viewingTicket.priority}</span>
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{viewingTicket.status}</dd>
              </div>
              <div>
                <dt>Reported By</dt>
                <dd>{viewingTicket.reportedBy}</dd>
              </div>
              <div>
                <dt>Reported On</dt>
                <dd>{viewingTicket.reportedOn}</dd>
              </div>
              <div>
                <dt>Assignee</dt>
                <dd>{TECHNICIANS.find((tech) => tech.id === viewingTicket.assigneeId)?.name ?? 'Unassigned'}</dd>
              </div>
            </dl>

            <div className="gh-modal-foot">
              <button className="gh-btn-outline" onClick={() => setViewingTicketId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default SupervisorDashboard;
