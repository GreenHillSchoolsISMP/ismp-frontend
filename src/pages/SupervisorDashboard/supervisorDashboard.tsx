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
import {
  addTicketCommunication,
  useTicketCommunications,
} from '../../utils/ticketCommunications';
import type { Incident, Priority, RecentTicket } from '../../types';
import { INITIAL_INCIDENTS, RECENT_TICKETS, TECHNICIANS } from '../../data/mockData';

export const SupervisorDashboard: React.FC = () => {
  const [incidents, setIncidents] = useState<Incident[]>(INITIAL_INCIDENTS);
  const [tickets, setTickets] = useState<RecentTicket[]>(RECENT_TICKETS);
  const { toasts, pushToast } = useToasts();
  const ticketCommunications = useTicketCommunications();
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [viewingTicketId, setViewingTicketId] = useState<string | null>(null);
  const [incidentActionComment, setIncidentActionComment] = useState('');
  const [ticketActionComment, setTicketActionComment] = useState('');
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [escalationQueueOpen, setEscalationQueueOpen] = useState(false);
  const [selectedTechnicians, setSelectedTechnicians] = useState<Record<string, string>>({});
  const viewing = incidents.find((i) => i.id === viewingId) ?? null;
  const viewingTicket = tickets.find((t) => t.id === viewingTicketId) ?? null;
  const unassignedIncidents = incidents.filter((incident) => !incident.assigneeId);
  const escalatedIncidents = incidents.filter((incident) => incident.escalated);

  const openIncident = (id: string) => {
    setIncidentActionComment('');
    setViewingId(id);
  };

  const openRecentTicket = (id: string) => {
    setTicketActionComment('');
    setViewingTicketId(id);
  };

  const recordSupervisorAction = (
    ticketId: string,
    action: string,
    comment: string
  ): boolean => {
    if (!comment.trim()) {
      pushToast('Add a comment explaining this action first.', 'error');
      return false;
    }
    try {
      addTicketCommunication({
        ticketId,
        author: 'Supervisor',
        type: 'action',
        action,
        message: comment,
      });
      return true;
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : 'Could not save the action comment.',
        'error'
      );
      return false;
    }
  };

  // 1. Reassign tickets across campus technicians
  const handleReassign = (id: string, technicianId: string) => {
    const tech = TECHNICIANS.find((t) => t.id === technicianId);
    setIncidents((prev) =>
      prev.map((i) => (i.id === id ? { ...i, assigneeId: technicianId } : i))
    );
    pushToast(`${id} reassigned to ${tech?.name}`, 'success');
  };

  const handleAssignUnassigned = (id: string) => {
    const technicianId = selectedTechnicians[id];
    const technician = TECHNICIANS.find((item) => item.id === technicianId);
    const incident = incidents.find((item) => item.id === id);

    if (!incident || incident.assigneeId || !technician) {
      pushToast('Choose a technician for an unassigned incident.', 'error');
      return;
    }

    setIncidents((prev) =>
      prev.map((item) => (item.id === id ? { ...item, assigneeId: technician.id } : item))
    );
    setSelectedTechnicians((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    pushToast(`${id} assigned to ${technician.name}`, 'success');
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
      prev.map((i) =>
        i.id === id ? { ...i, sla: 'Breached' as const, escalated: true } : i
      )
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
            onAssign={() => setAssignDialogOpen(true)}
            onEscalate={() => setEscalationQueueOpen(true)}
            onFilter={() => pushToast('Open filter panel', 'info')}
          />

          <ActiveIncidentsTable
            incidents={incidents}
            technicians={TECHNICIANS}
            onView={openIncident}
          />

          <RecentTicketsTable
            tickets={tickets}
            onView={openRecentTicket}
          />

          {escalationQueueOpen && (
            <div
              className="gh-modal-overlay"
              data-testid="escalation-queue-dialog"
              onClick={() => setEscalationQueueOpen(false)}
            >
              <section
                className="gh-modal gh-escalation-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="escalation-queue-title"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="gh-modal-head">
                  <div>
                    <span className="gh-modal-eyebrow">Supervisor dashboard</span>
                    <h3 id="escalation-queue-title">SLA Escalation Queue</h3>
                  </div>
                  <button
                    type="button"
                    className="gh-modal-close"
                    aria-label="Close escalation queue"
                    onClick={() => setEscalationQueueOpen(false)}
                  >
                    ✕
                  </button>
                </div>

                <p className="gh-escalation-summary">
                  {escalatedIncidents.length} escalated incident{escalatedIncidents.length === 1 ? '' : 's'}
                </p>

                {escalatedIncidents.length === 0 ? (
                  <p className="gh-empty">There are no escalated incidents right now.</p>
                ) : (
                  <div className="gh-table-wrap">
                    <table className="gh-table gh-escalation-table">
                      <thead>
                        <tr>
                          <th>Ticket number</th>
                          <th>Description</th>
                          <th>Should be solved by</th>
                        </tr>
                      </thead>
                      <tbody>
                        {escalatedIncidents.map((incident) => (
                          <tr key={incident.id} data-testid={`escalated-incident-${incident.id}`}>
                            <td className="gh-id">{incident.id}</td>
                            <td>{incident.description ?? incident.title}</td>
                            <td>{incident.resolutionTarget ?? 'SLA target not set'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>
          )}

          {assignDialogOpen && (
            <div
              className="gh-modal-overlay"
              data-testid="assign-dialog"
              onClick={() => setAssignDialogOpen(false)}
            >
              <section
                className="gh-modal gh-assign-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="assign-dialog-title"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="gh-modal-head">
                  <div>
                    <span className="gh-modal-eyebrow">Incident queue</span>
                    <h3 id="assign-dialog-title">Assign an unassigned incident</h3>
                  </div>
                  <button
                    type="button"
                    className="gh-modal-close"
                    aria-label="Close assign dialog"
                    onClick={() => setAssignDialogOpen(false)}
                  >
                    ✕
                  </button>
                </div>

                {unassignedIncidents.length === 0 ? (
                  <p className="gh-empty">There are no unassigned incidents right now.</p>
                ) : (
                  <ul className="gh-assign-list">
                    {unassignedIncidents.map((incident) => (
                      <li key={incident.id} data-testid={`unassigned-incident-${incident.id}`}>
                        <div className="gh-assign-incident">
                          <strong>{incident.id} · {incident.title}</strong>
                          <span>{incident.department} · {incident.priority} priority</span>
                        </div>
                        <div className="gh-assign-controls">
                          <label className="gh-sr-only" htmlFor={`assign-tech-${incident.id}`}>
                            Technician for {incident.id}
                          </label>
                          <select
                            id={`assign-tech-${incident.id}`}
                            className="gh-select"
                            value={selectedTechnicians[incident.id] ?? ''}
                            onChange={(event) => {
                              const technicianId = event.currentTarget.value;
                              setSelectedTechnicians((prev) => ({
                                ...prev,
                                [incident.id]: technicianId,
                              }));
                            }}
                          >
                            <option value="">Select a technician</option>
                            {TECHNICIANS.map((technician) => (
                              <option key={technician.id} value={technician.id}>
                                {technician.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            className="gh-btn-primary"
                            data-testid={`assign-incident-${incident.id}`}
                            disabled={!selectedTechnicians[incident.id]}
                            onClick={() => handleAssignUnassigned(incident.id)}
                          >
                            Assign
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* Incident summary and available actions */}
      {viewing && (
        <div
          className="gh-modal-overlay"
          onClick={() => { setViewingId(null); setIncidentActionComment(''); }}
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
              <button className="gh-modal-close" onClick={() => { setViewingId(null); setIncidentActionComment(''); }} aria-label="Close">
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
              <div className="gh-detail-action-group">
                <label htmlFor={`incident-action-comment-${viewing.id}`}>
                  Comment explaining this action
                </label>
                <textarea
                  id={`incident-action-comment-${viewing.id}`}
                  className="gh-action-comment"
                  data-testid={`incident-action-comment-${viewing.id}`}
                  value={incidentActionComment}
                  onChange={(event) => setIncidentActionComment(event.currentTarget.value)}
                  placeholder="Explain why you are taking this action..."
                  rows={3}
                />
              </div>
              <div className="gh-detail-action-buttons">
                {(viewing.sla === 'At Risk' || viewing.sla === 'Breached') && (
                  <button
                    type="button"
                    className="gh-btn-outline danger"
                    data-testid={`detail-escalate-${viewing.id}`}
                    disabled={!incidentActionComment.trim()}
                    onClick={() => {
                      if (recordSupervisorAction(viewing.id, 'Escalated', incidentActionComment)) {
                        handleEscalate(viewing.id);
                        setIncidentActionComment('');
                      }
                    }}
                  >
                    Escalate
                  </button>
                )}
                {viewing.sla === 'Needs Review' && (
                  <button
                    type="button"
                    className="gh-btn-outline"
                    data-testid={`detail-review-${viewing.id}`}
                    disabled={!incidentActionComment.trim()}
                    onClick={() => {
                      if (recordSupervisorAction(viewing.id, 'Reviewed', incidentActionComment)) {
                        handleReview(viewing.id);
                        setIncidentActionComment('');
                      }
                    }}
                  >
                    Review
                  </button>
                )}
                <button
                  type="button"
                  className="gh-btn-outline"
                  data-testid={`detail-approve-expenditure-${viewing.id}`}
                  disabled={!incidentActionComment.trim()}
                  onClick={() => {
                    if (recordSupervisorAction(viewing.id, 'Expenditure approved', incidentActionComment)) {
                      handleApproveExpenditure(viewing.id);
                      setIncidentActionComment('');
                    }
                  }}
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
                      disabled={!incidentActionComment.trim()}
                      onClick={() => {
                        if (recordSupervisorAction(viewing.id, `Reassigned to ${technician.name}`, incidentActionComment)) {
                          handleReassign(viewing.id, technician.id);
                          setIncidentActionComment('');
                        }
                      }}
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
                  disabled={!incidentActionComment.trim()}
                  onChange={(event) =>
                    {
                      const priority = event.currentTarget.value as Priority;
                      if (recordSupervisorAction(viewing.id, `Priority changed to ${priority}`, incidentActionComment)) {
                        handleChangePriority(viewing.id, priority);
                        setIncidentActionComment('');
                      }
                    }
                  }
                >
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </div>
            </section>

            <section className="gh-action-history" aria-label="Ticket comments and feedback">
              <h4>Comments and feedback</h4>
              {ticketCommunications.filter((entry) => entry.ticketId === viewing.id).length === 0 ? (
                <p>No comments or feedback yet.</p>
              ) : (
                <ul>
                  {ticketCommunications
                    .filter((entry) => entry.ticketId === viewing.id)
                    .map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.author} · {entry.action}</strong>
                        <p>{entry.message}</p>
                        <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <div className="gh-modal-foot">
              <button className="gh-btn-outline" onClick={() => { setViewingId(null); setIncidentActionComment(''); }}>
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
          onClick={() => { setViewingTicketId(null); setTicketActionComment(''); }}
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
              <button className="gh-modal-close" onClick={() => { setViewingTicketId(null); setTicketActionComment(''); }} aria-label="Close">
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
                <label htmlFor={`ticket-action-comment-${viewingTicket.id}`}>
                  Comment explaining this action
                </label>
                <textarea
                  id={`ticket-action-comment-${viewingTicket.id}`}
                  className="gh-action-comment"
                  data-testid={`ticket-action-comment-${viewingTicket.id}`}
                  value={ticketActionComment}
                  onChange={(event) => setTicketActionComment(event.currentTarget.value)}
                  placeholder="Explain why you are taking this action..."
                  rows={3}
                />
              </div>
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
                      disabled={!ticketActionComment.trim()}
                      onClick={() => {
                        if (recordSupervisorAction(viewingTicket.id, `Assigned to ${technician.name}`, ticketActionComment)) {
                          handleAssignTicket(viewingTicket.id, technician.id);
                          setTicketActionComment('');
                        }
                      }}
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
                  disabled={viewingTicket.escalated || !ticketActionComment.trim()}
                  onClick={() => {
                    if (recordSupervisorAction(viewingTicket.id, 'Escalated', ticketActionComment)) {
                      handleTicketEscalate(viewingTicket.id);
                      setTicketActionComment('');
                    }
                  }}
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
                  disabled={!ticketActionComment.trim()}
                  onChange={(event) =>
                    {
                      const priority = event.currentTarget.value as Priority;
                      if (recordSupervisorAction(viewingTicket.id, `Priority changed to ${priority}`, ticketActionComment)) {
                        handleTicketChangePriority(viewingTicket.id, priority);
                        setTicketActionComment('');
                      }
                    }
                  }
                >
                  {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                    <option key={priority} value={priority}>{priority}</option>
                  ))}
                </select>
              </div>
            </section>

            <section className="gh-action-history" aria-label="Ticket comments and feedback">
              <h4>Comments and feedback</h4>
              {ticketCommunications.filter((entry) => entry.ticketId === viewingTicket.id).length === 0 ? (
                <p>No comments or feedback yet.</p>
              ) : (
                <ul>
                  {ticketCommunications
                    .filter((entry) => entry.ticketId === viewingTicket.id)
                    .map((entry) => (
                      <li key={entry.id}>
                        <strong>{entry.author} · {entry.action}</strong>
                        <p>{entry.message}</p>
                        <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                      </li>
                    ))}
                </ul>
              )}
            </section>

            <div className="gh-modal-foot">
              <button className="gh-btn-outline" onClick={() => { setViewingTicketId(null); setTicketActionComment(''); }}>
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