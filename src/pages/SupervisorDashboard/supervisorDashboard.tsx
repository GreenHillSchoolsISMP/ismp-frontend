import React, { useEffect, useState } from 'react';
import type { OfficerQueueQuery } from '../../api/officer';
import { useQueueList } from './useQueueList';
import { toSupervisorIncident } from './supervisorTickets';
import { toSupervisorRequest } from './supervisorRequests';
import {RecentRequestsTable} from '../../components/RecentRequestsTable'
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { CircleCheck, Clock, Tickets, Timer } from 'lucide-react';
import './supervisorDashboard.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { MetricCard } from '../../components/metricCard';
import { ActionBanner } from '../../components/ActionBanner';
import { ActiveIncidentsTable } from '../../components/ActiveIncidentTable';
import { ToastStack } from '../../components/ToastStack';
import { IncidentDetailsPage } from './IncidentDetailsPage';
import { RecentTicketDetailsPage } from './RecentTicketDetailsPage';
import { useToasts } from '../../hooks/useToasts';
import { useCan } from '../../context/UserContext';
import { addTicketMovement, useTicketMovements } from '../../utils/ticketMovements';
import { useQueueSummary } from './useQueueSummary';
import { toApiError } from '../../api/client';
import {
  changeTicketPriority,
  escalateTicket,
  PRIORITY_TO_API,
  reassignTicket,
} from '../../api/supervisorActions';
import {
  addTicketCommunication,
  useTicketCommunications,
} from '../../utils/ticketCommunications';
import {
  escalateTicketToTier3,
  escalationForTicket,
  useTicketEscalations,
} from '../../utils/ticketEscalations';
import { useTicketProgress, withProgress } from '../../utils/ticketProgress';
import type { Incident, Priority, RecentTicket, TransferRequest } from '../../types';
import { NO_CAMPUS } from '../../utils/campus';


const ACTIVE_INCIDENTS_QUERY: OfficerQueueQuery = {
  kind: 'incident', state: 'OPEN,IN_PROGRESS', ordering: 'priority', page: 1, pageSize: 10,
};
const RECENT_REQUESTS_QUERY: OfficerQueueQuery = {
  kind: 'service', ordering: '-created_at', page: 1, pageSize: 10,
};

export const SupervisorDashboard: React.FC = () => {
  const can = useCan();
  const canTransfer = can('ticket:transfer');
  const canAssign = can('ticket:assign');
  const canReassign = can('ticket:reassign');
  const canChangePriority = can('ticket:change-priority');
  const canEscalate = can('ticket:escalate');
  const canAddNotes = can('ticket:work-notes');
  const navigate = useNavigate();
  const location = useLocation();
  const { incidentId, ticketId } = useParams<{ incidentId: string; ticketId: string }>();
  const routeState = location.state as { incidents?: Incident[]; tickets?: RecentTicket[] } | null;
  const [incidents, setIncidents] = useState<Incident[]>(() => routeState?.incidents ?? []);
  const [tickets, setTickets] = useState<RecentTicket[]>(() => routeState?.tickets ?? []);
  const activeLoad = useQueueList(ACTIVE_INCIDENTS_QUERY, toSupervisorIncident);
  const requestsLoad = useQueueList(RECENT_REQUESTS_QUERY, toSupervisorRequest);
  useEffect(() => {
    if (!routeState?.incidents && activeLoad.items) setIncidents(activeLoad.items);
  }, [routeState, activeLoad.items]);
  const ticketProgress = useTicketProgress();
  const currentTickets = React.useMemo(
    () => tickets.map((ticket) => withProgress(ticket, ticketProgress)),
    [ticketProgress, tickets]
  );
  const { escalations, error: escalationError } = useTicketEscalations(currentTickets);
  const { toasts, pushToast } = useToasts();
  const queueSummary = useQueueSummary();
  const cards = queueSummary.numbers;
  const cardNote = queueSummary.error
    ? 'Could not load this number'
    : queueSummary.loading
      ? 'Loading…'
      : undefined;
  const ticketCommunications = useTicketCommunications();
  const ticketMovements = useTicketMovements();
  const [incidentActionComment, setIncidentActionComment] = useState('');
  const [ticketActionComment, setTicketActionComment] = useState('');
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedTechnicians, setSelectedTechnicians] = useState<Record<string, string>>({});
  const viewing = incidents.find((i) => i.id === incidentId) ?? null;
  const viewingTicket = currentTickets.find((ticket) => ticket.id === ticketId) ?? null;
  const unassignedIncidents = incidents.filter((incident) => !incident.assigneeId);
  
    // Names the server just gave us (after an assign/reassign) come first, so the
  // table can show someone who held none of the loaded tickets before.
  const assignedNames = incidents
    .filter((incident) => incident.assigneeId && incident.assigneeName)
    .map((incident) => ({ id: incident.assigneeId!, name: incident.assigneeName! }));
  const tableTechnicians = [...assignedNames, ...activeLoad.technicians];

  const openIncident = (id: string) => {
    setIncidentActionComment('');
    navigate(`/incidents/${encodeURIComponent(id)}`, { state: { incidents } });
  };

  const openRequest = (id: string) =>
  navigate(`/requests/${encodeURIComponent(id)}`, {
    state: { from: location.pathname, ticket: { id } },
  });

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

  const technicianName = (technicianId?: string) =>
    tableTechnicians.find((t) => t.id === technicianId)?.name ?? 'Unassigned';

  const trackReassignment = (
    ticket: { id: string; title: string; assigneeId?: string },
    technicianId: string,
    reason: string
  ) => {
    if (ticket.assigneeId === technicianId) return;
    addTicketMovement({
      ticketId: ticket.id,
      ticketTitle: ticket.title,
      kind: 'reassign',
      from: technicianName(ticket.assigneeId),
      to: technicianName(technicianId),
      reason: reason.trim(),
      movedBy: 'Supervisor',
    });
  };

 
  // 3. Approve minor expenditures/requisitions
  const handleApproveExpenditure = (id: string) => {
    pushToast(`Expenditure approved for ${id}`, 'success');
  };

    // Reassign / assign, priority and escalate now go to the server. Each says
  // whether it worked so the page only clears the reason after a success.
  const handleReassign = async (
    id: string,
    technicianId: string,
    reason: string
  ): Promise<boolean> => {
    try {
      const result = await reassignTicket(id, Number(technicianId), reason);
      setIncidents((prev) =>
        prev.map((i) =>
          i.id === id
            ? {
                ...i,
                assigneeId:
                  result.assigned_to_id === null ? undefined : String(result.assigned_to_id),
                assigneeName: result.assigned_to_name || undefined,
              }
            : i
        )
      );
      pushToast(`${id} assigned to ${result.assigned_to_name}`, 'success');
      return true;
    } catch (error) {
      pushToast(toApiError(error).message, 'error');
      return false;
    }
  };

  const handleChangePriority = async (
    id: string,
    priority: Priority,
    reason: string
  ): Promise<boolean> => {
    try {
      await changeTicketPriority(id, PRIORITY_TO_API[priority], reason);
      setIncidents((prev) => prev.map((i) => (i.id === id ? { ...i, priority } : i)));
      pushToast(`${id} priority set to ${priority}`, 'success');
      return true;
    } catch (error) {
      pushToast(toApiError(error).message, 'error');
      return false;
    }
  };

  const handleEscalate = async (id: string, reason: string): Promise<boolean> => {
    try {
      await escalateTicket(id, reason);
      setIncidents((prev) => prev.map((i) => (i.id === id ? { ...i, escalated: true } : i)));
      pushToast(`${id} escalated`, 'warning');
      return true;
    } catch (error) {
      pushToast(toApiError(error).message, 'error');
      return false;
    }
  };

    // TEMPORARY: the Assign dialog still uses the sample technicians and a
  // browser-only record. Stage 2 moves it to the server.
  const handleAssignUnassigned = (id: string) => {
    const technicianId = selectedTechnicians[id];
    const technician = tableTechnicians.find((item) => item.id === technicianId);
    const incident = incidents.find((item) => item.id === id);

    if (!incident || incident.assigneeId || !technician) {
      pushToast('Choose a technician for an unassigned incident.', 'error');
      return;
    }

    trackReassignment(incident, technician.id, 'Assigned from the unassigned queue');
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
    const tech = tableTechnicians.find((t) => t.id === technicianId);
    const ticket = tickets.find((t) => t.id === id);
    if (ticket) trackReassignment(ticket, technicianId, ticketActionComment);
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
    const ticket = tickets.find((item) => item.id === id);
    if (!ticket) return;
    try {
      escalateTicketToTier3(ticket, 'Manually escalated by a supervisor.');
    } catch (error) {
      pushToast(
        error instanceof Error ? error.message : 'Could not escalate this ticket.',
        'error'
      );
      return;
    }
    setTickets((prev) =>
      prev.map((t) => (t.id === id ? { ...t, escalated: true } : t))
    );
    pushToast(`${id} escalated to Tier 3`, 'warning');
  };

  // Transfers: re-home a ticket and log the reason in its history.
  const transferTicket = (
    id: string,
    request: TransferRequest,
    from: { title: string; department: string; campus: string },
    apply: () => void
  ) => {
    const destination = `${request.department}, ${request.campus}`;
    const recorded = recordSupervisorAction(
      id,
      `Transferred from ${from.department}, ${from.campus} to ${destination}`,
      request.reason
    );
    if (!recorded) return;
    addTicketMovement({
      ticketId: id,
      ticketTitle: from.title,
      kind: 'transfer',
      from: `${from.department}, ${from.campus}`,
      to: destination,
      reason: request.reason,
      movedBy: 'Supervisor',
    });
    apply();
    pushToast(`${id} transferred to ${destination}`, 'success');
  };

  const handleTransfer = (id: string, request: TransferRequest) => {
    const incident = incidents.find((i) => i.id === id);
    if (!incident) return;
    transferTicket(
      id,
      request,
      { title: incident.title, department: incident.department, campus: incident.campus ?? NO_CAMPUS },
      () =>
        setIncidents((prev) =>
          prev.map((i) =>
            i.id === id
              ? { ...i, department: request.department, campus: request.campus, assigneeId: undefined }
              : i
          )
        )
    );
  };

  const handleTicketTransfer = (id: string, request: TransferRequest) => {
    const ticket = tickets.find((t) => t.id === id);
    if (!ticket) return;
    transferTicket(id, request, ticket, () =>
      setTickets((prev) =>
        prev.map((t) =>
          t.id === id
            ? { ...t, department: request.department, campus: request.campus, assigneeId: undefined }
            : t
        )
      )
    );
  };

  if (incidentId) {
    return (
      <IncidentDetailsPage
        incident={viewing}
        comments={ticketCommunications.filter((entry) => entry.ticketId === incidentId)}
        comment={incidentActionComment}
        setComment={setIncidentActionComment}
        toasts={toasts}
        onBack={() => navigate('/dashboard', { state: { incidents } })}
        onRecordAction={recordSupervisorAction}
        onEscalate={handleEscalate}
        onReview={handleReview}
        onApproveExpenditure={handleApproveExpenditure}
        onReassign={handleReassign}
        onChangePriority={handleChangePriority}
        onTransfer={handleTransfer}
        movements={ticketMovements.filter((entry) => entry.ticketId === incidentId)}
        canTransfer={canTransfer}
        canAssign={canAssign}
        canReassign={canReassign}
        canChangePriority={canChangePriority}
        canEscalate={canEscalate}
        canAddNotes={canAddNotes}
      />
    );
  }

  if (ticketId) {
    return (
      <RecentTicketDetailsPage
        ticket={viewingTicket}
        technicians={tableTechnicians}
        escalation={escalationForTicket(ticketId, escalations)}
        escalationError={escalationError}
        comments={ticketCommunications.filter((entry) => entry.ticketId === ticketId)}
        comment={ticketActionComment}
        setComment={setTicketActionComment}
        toasts={toasts}
        onBack={() => navigate('/dashboard', { state: { tickets } })}
        onRecordAction={recordSupervisorAction}
        onAssign={handleAssignTicket}
        onEscalate={handleTicketEscalate}
        onChangePriority={handleTicketChangePriority}
        onTransfer={handleTicketTransfer}
        movements={ticketMovements.filter((entry) => entry.ticketId === ticketId)}
        canTransfer={canTransfer}
      />
    );
  }

  return (
    <DashboardLayout
      title="Manage incidents"
      onSearch={(v: string) => v && pushToast(`Searching: ${v}`, 'info')}
      onOpenNotifications={() => pushToast('3 new escalations', 'warning')}
    >
          <div className="sd-page" />
          <div className="gh-section-head">
            <h2>Executive Overview</h2>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="gh-btn-outline" onClick={() => navigate('/sla-configuration')}>
                ⚙ Configure SLA Timers
              </button>
              <button className="gh-btn-outline" onClick={() => pushToast('Campus report exported', 'success')}>
                📄 Export Report
              </button>
            </div>
          </div>

          <div className="gh-metrics">
            <MetricCard title="Active Tickets" value={cards?.active ?? '—'} caption={cardNote ?? 'Open and in progress'} icon={Tickets} tone="blue" />
            <MetricCard title="SLA Breached" value={cards?.breached ?? '—'} caption={cardNote ?? 'Past their deadline'} icon={Timer} tone="rose" />
            <MetricCard title="SLA At Risk" value={cards?.atRisk ?? '—'} caption={cardNote ?? 'Used 75% of their time'} icon={Clock} tone="amber" />
            <MetricCard title="Resolved Today" value={cards?.resolvedToday ?? '—'} caption={cardNote ?? 'Since midnight'} icon={CircleCheck} tone="green" />
          </div>
          {activeLoad.loading && !activeLoad.items && (
            <p className="gh-muted" role="status">Loading tickets…</p>
          )}
          {(activeLoad.error || requestsLoad.error) && (
            <p className="gh-empty" role="alert">
              Could not load tickets: {activeLoad.error ?? requestsLoad.error}{' '}
              <button
                type="button"
                className="gh-btn-outline"
                onClick={() => {
                  activeLoad.reload();
                  requestsLoad.reload();
                }}
              >
                Retry
              </button>
            </p>
          )}
          <ActionBanner
            onAssign={() => setAssignDialogOpen(true)}
            onEscalate={() =>
              navigate('/sla-escalations', {
                state: { incidents },
              })
            }
            onFilter={() => pushToast('Open filter panel', 'info')}
          />

          <ActiveIncidentsTable
          incidents={incidents}
          technicians={tableTechnicians}
          total={routeState?.incidents || !activeLoad.items ? undefined : activeLoad.total}
          onView={openIncident}
          onViewAll={() => navigate('/dashboard/all-incidents')}
          />
         <RecentRequestsTable
          requests={requestsLoad.items ?? []}
          total={requestsLoad.total}
          loading={requestsLoad.loading && !requestsLoad.items}
          error={Boolean(requestsLoad.error)}
          onView={openRequest}
          onViewAll={() => navigate('/dashboard/all-requests')}
          />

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
                            {tableTechnicians.map((technician) => (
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

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};