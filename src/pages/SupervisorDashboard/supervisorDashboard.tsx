import React, { useState } from 'react';
import { CircleCheck, Clock, Tickets, Timer } from 'lucide-react';
import './supervisorDashboard.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MetricCard } from '../../components/metricCard';
import { ActionBanner } from '../../components/ActionBanner';
import { ActiveIncidentsTable } from '../../components/ActiveIncidentTable';
import { RecentTicketsTable } from '../../components/RecentTicketsTable';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import type { Incident, Priority, RecentTicket } from '../../types';
import { INITIAL_INCIDENTS, RECENT_TICKETS, TECHNICIANS } from '../../data/mockData';

export const SupervisorDashboard: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [tickets, setTickets] = useState<RecentTicket[]>(RECENT_TICKETS);
  const { toasts, pushToast } = useToasts();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewingTicketId, setViewingTicketId] = useState<string | null>(null);
  const viewing = incidents.find((i) => i.id === viewingId) ?? null;
  const viewingTicket = tickets.find((t) => t.id === viewingTicketId) ?? null;

  const openIncident = (id: string) => {
    setViewingId(id);
  };

  // 1. Reassign tickets across campus technicians
  const handleReassign = (id: string, technicianId: string) => {
    const tech = TECHNICIANS.find((t) => t.id === technicianId);
    setIncidents((prev) =>
      prev.map((i) => (i.id === id ? { ...i, assigneeId: technicianId } : i))
    );
    pushToast(`${id} reassigned to ${tech?.name}`, 'success');
  };

  // 2. Change priority levels
  const handleChangePriority = (id: string, priority: Priority) => {
    setIncidents((prev) =>
      prev.map((i) => (i.id === id ? { ...i, priority } : i))
    );
    pushToast(`${id} priority set to ${priority}`, 'info');
  };

  // 3. Approve minor expenditures/requisitions
  const handleApproveExpenditure = (id: string) => {
    pushToast(`Expenditure approved for ${id}`, 'success');
  };

  // 4. Manage SLA breach escalations
  const handleEscalate = (id: string) => {
    setIncidents((prev) =>
      prev.map((i) => (i.id === id ? { ...i, sla: 'Breached' as const } : i))
    );
    pushToast(`${id} escalated to Tier 3`, 'warning');
  };

  const handleReview = (id: string) => {
    setIncidents((prev) =>
      prev.map((incident) =>
        incident.id === id ? { ...incident, sla: 'On Track' } : incident
      )
    );
    pushToast(`${id} marked as reviewed`, 'success');
  };

  // Recent ticket actions
  const handleAssignTicket = (id: string, technicianId: string) => {
    const tech = TECHNICIANS.find((t) => t.id === technicianId);
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, assigneeId: technicianId } : t))
    );
    pushToast(`${id} assigned to ${tech?.name}`, 'success');
  };

  const handleTicketChangePriority = (id: string, priority: Priority) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, priority } : t))
    );
    pushToast(`${id} priority set to ${priority}`, 'info');
  };

  const handleTicketEscalate = (id: string) => {
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, escalated: true } : t))
    );
    pushToast(`${id} escalated to Tier 3`, 'warning');
  };

  return (
    <DashboardLayout
      onSearch={(v: string) => v && pushToast(`Searching: ${v}`, 'info')}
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
            <MetricCard title="Active Tickets" value={142} trend="12% vs last week" trendType="up" icon={Tickets} tone="blue" />
            <MetricCard title="SLA Breached" value={8} trend="2% vs last week" trendType="down" icon={Timer} tone="rose" />
            <MetricCard title="SLA At Risk" value={2} trend="1% vs last week" trendType="down" icon={Clock} tone="amber" />
            <MetricCard title="Resolved Today" value={64} trend="12% vs last week" trendType="up" icon={CircleCheck} tone="green" />
          </div>

          <ActionBanner
            onAssign={() => pushToast('Open Assign Technician dialog', 'info')}
            onEscalate={() => pushToast('Open SLA Escalation queue', 'warning')}
            onFilter={() => pushToast('Open filter panel', 'info')}
          />

          <ActiveIncidentsTable
            incidents={incidents}
            technicians={TECHNICIANS}
            onView={openIncident}
          />

          <RecentTicketsTable
            tickets={tickets}
            onView={setViewingTicketId}
          />

      {/* Incident summary and available actions */}
      {viewing && (
        <div
          className="gh-modal-overlay"
          onClick={() => setViewingId(null)}
          data-testid="incident-modal"
        >
          <div
            className="gh-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Incident ${viewing.id}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="gh-modal-head">
              <div>
                <span className="gh-modal-eyebrow">Incident</span>
                <h3>{viewing.id}</h3>
              </div>
              <button className="gh-modal-close" onClick={() => setViewingId(null)} aria-label="Close">
                ✕
              </button>
            </div>

            <p className="gh-modal-title">{viewing.title}</p>

            <dl className="gh-modal-grid">
              <div>
                <dt>Department</dt>
                <dd>{viewing.department}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>
                  <span className={`gh-badge ${viewing.priority.toLowerCase()}`}>{viewing.priority}</span>
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span className={`gh-sla ${viewing.sla.toLowerCase().replace(' ', '-')}`}>{viewing.sla}</span>
                </dd>
              </div>
              <div>
                <dt>Opened</dt>
                <dd>{viewing.opened}</dd>
              </div>
              <div>
                <dt>Assignee</dt>
                <dd>
                  {TECHNICIANS.find((t) => t.id === viewing.assigneeId)?.name ?? 'Unassigned'}
                </dd>
              </div>
            </dl>

            <section className="gh-detail-actions" aria-label="Incident actions">
              <h4>Actions</h4>
              <div className="gh-detail-action-buttons">
                {(viewing.sla === 'At Risk' || viewing.sla === 'Breached') && (
                  <button
                    type="button"
                    className="gh-btn-outline danger"
                    data-testid={`detail-escalate-${viewing.id}`}
                    onClick={() => handleEscalate(viewing.id)}
                  >
                    Escalate
                  </button>
                )}
                {viewing.sla === 'Needs Review' && (
                  <button
                    type="button"
                    className="gh-btn-outline"
                    data-testid={`detail-review-${viewing.id}`}
                    onClick={() => handleReview(viewing.id)}
                  >
                    Review
                  </button>
                )}
                <button
                  type="button"
                  className="gh-btn-outline"
                  data-testid={`detail-approve-expenditure-${viewing.id}`}
                  onClick={() => handleApproveExpenditure(viewing.id)}
                >
                  Approve Expenditure
                </button>
              </div>

              <div className="gh-detail-action-group">
                <h5>Reassign to</h5>
                <div className="gh-detail-action-buttons">
                  {TECHNICIANS.map((technician) => (
                    <button
                      type="button"
                      key={technician.id}
                      className={`gh-btn-outline ${viewing.assigneeId === technician.id ? 'selected' : ''}`}
                      data-testid={`detail-reassign-${viewing.id}-${technician.id}`}
                      aria-pressed={viewing.assigneeId === technician.id}
                      onClick={() => handleReassign(viewing.id, technician.id)}
                    >
                      {technician.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="gh-detail-action-group">
                <label htmlFor={`detail-priority-${viewing.id}`}>Change priority</label>
                <select
                  id={`detail-priority-${viewing.id}`}
                  className="gh-select"
                  data-testid={`detail-priority-${viewing.id}`}
                  value={viewing.priority}
                  onChange={(event) =>
                    handleChangePriority(viewing.id, event.currentTarget.value as Priority)
                  }
                >
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </div>
            </section>

            <div className="gh-modal-foot">
              <button className="gh-btn-outline" onClick={() => setViewingId(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recent ticket summary and available actions */}
      {viewingTicket && (
        <div
          className="gh-modal-overlay"
          onClick={() => setViewingTicketId(null)}
          data-testid="ticket-modal"
        >
          <div
            className="gh-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Ticket ${viewingTicket.id}`}
            onClick={(e) => e.stopPropagation()}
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
                  <span className={`gh-badge ${viewingTicket.priority.toLowerCase()}`}>
                    {viewingTicket.priority}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{viewingTicket.status}</dd>
              </div>
              <div>
                <dt>Escalation</dt>
                <dd>{viewingTicket.escalated ? 'Escalated' : 'Not escalated'}</dd>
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
                <dd>
                  {TECHNICIANS.find((t) => t.id === viewingTicket.assigneeId)?.name ?? 'Unassigned'}
                </dd>
              </div>
            </dl>

            <section className="gh-ticket-description" aria-label="Ticket description">
              <h4>Description</h4>
              <p>{viewingTicket.description}</p>
            </section>

            <section className="gh-detail-actions" aria-label="Ticket actions">
              <h4>Actions</h4>
              <div className="gh-detail-action-group">
                <h5>Assign to technical team</h5>
                <div className="gh-detail-action-buttons">
                  {TECHNICIANS.map((technician) => (
                    <button
                      type="button"
                      key={technician.id}
                      className={`gh-btn-outline ${viewingTicket.assigneeId === technician.id ? 'selected' : ''}`}
                      data-testid={`detail-assign-ticket-${viewingTicket.id}-${technician.id}`}
                      aria-pressed={viewingTicket.assigneeId === technician.id}
                      onClick={() => handleAssignTicket(viewingTicket.id, technician.id)}
                    >
                      {technician.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="gh-detail-action-buttons">
                <button
                  type="button"
                  className="gh-btn-outline danger"
                  data-testid={`detail-escalate-ticket-${viewingTicket.id}`}
                  disabled={viewingTicket.escalated}
                  onClick={() => handleTicketEscalate(viewingTicket.id)}
                >
                  {viewingTicket.escalated ? 'Already escalated' : 'Escalate'}
                </button>
              </div>

              <div className="gh-detail-action-group">
                <label htmlFor={`detail-ticket-priority-${viewingTicket.id}`}>Change priority</label>
                <select
                  id={`detail-ticket-priority-${viewingTicket.id}`}
                  className="gh-select"
                  data-testid={`detail-ticket-priority-${viewingTicket.id}`}
                  value={viewingTicket.priority}
                  onChange={(event) =>
                    handleTicketChangePriority(
                      viewingTicket.id,
                      event.currentTarget.value as Priority,
                    )
                  }
                >
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </div>
            </section>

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