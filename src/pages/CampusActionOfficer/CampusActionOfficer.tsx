import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CircleCheck,
  Hand,
  Inbox,
  Pause,
  Play,
  UserRoundPlus,
  type LucideIcon,
} from 'lucide-react';
import './campusActionOfficer.css';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { useToasts } from '../../hooks/useToasts';
import { useCan } from '../../context/UserContext';
import { CAMPUS_QUEUE_TICKETS, CURRENT_OFFICER, TECHNICIANS } from '../../data/mockData';
import type { RecentTicketStatus } from '../../types';
import { addTicketCommunication, useTicketCommunications } from '../../utils/ticketCommunications';
import { saveTicketProgress, useTicketProgress, withProgress, type OfficerTicket } from '../../utils/ticketProgress';
import { addWorkNote, useWorkNotes } from '../../utils/workNotes';
import { DEFAULT_STATUS_MESSAGE, statusClass } from './officerStatus';
import { TicketWorkPage } from './TicketWorkPage';

type QueueView = 'all' | 'unassigned' | 'mine' | 'resolved';

const VIEWS: { key: QueueView; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unassigned', label: 'Unassigned' },
  { key: 'mine', label: 'My Tickets' },
  { key: 'resolved', label: 'Resolved' },
];

const MATCHES: Record<QueueView, (ticket: OfficerTicket) => boolean> = {
  all: () => true,
  unassigned: (ticket) => !ticket.assigneeId,
  mine: (ticket) => ticket.assigneeId === CURRENT_OFFICER.id && ticket.status !== 'Resolved',
  resolved: (ticket) => ticket.status === 'Resolved',
};

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

interface StatTileProps {
  title: string;
  value: number;
  icon: LucideIcon;
  tone: 'blue' | 'rose' | 'amber' | 'green';
}

const StatTile = ({ title, value, icon: Icon, tone }: StatTileProps) => (
  <div className="gh-metric" data-testid={`officer-stat-${title.replace(/\s+/g, '-').toLowerCase()}`}>
    <div>
      <p className="gh-metric-title">{title}</p>
      <p className="gh-metric-value">{value}</p>
    </div>
    <span className={`gh-metric-icon ${tone}`}>
      <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
    </span>
  </div>
);

/**
 * Level 2 workspace: the Campus Action Officer's department queue for their
 * campus, where they assign and accept tickets, move them between In Progress,
 * Pending and Resolved, and keep internal work notes.
 */
export const CampusActionOfficer = () => {
  const can = useCan();
  const navigate = useNavigate();
  const { ticketId } = useParams<{ ticketId: string }>();
  const { toasts, pushToast } = useToasts();
  const progress = useTicketProgress();
  const communications = useTicketCommunications();
  const workNotes = useWorkNotes();
  const [view, setView] = useState<QueueView>('all');

  const queue = useMemo(
    () =>
      CAMPUS_QUEUE_TICKETS.filter(
        (ticket) =>
          ticket.campus === CURRENT_OFFICER.campus &&
          ticket.department === CURRENT_OFFICER.department
      ).map((ticket) => withProgress(ticket, progress)),
    [progress]
  );

  const backToQueue = () => navigate('/officer');

  const assignToMe = (ticket: OfficerTicket) => {
    if (ticket.assigneeId) {
      pushToast('This ticket is already assigned.', 'error');
      return;
    }
    try {
      saveTicketProgress(ticket, { assigneeId: CURRENT_OFFICER.id });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: 'Ticket assigned',
        message: `${CURRENT_OFFICER.name} assigned this ticket to themselves.`,
      });
      pushToast(`${ticket.id} assigned to you`, 'success');
    } catch (error) {
      pushToast(errorMessage(error, 'Could not assign this ticket.'), 'error');
    }
  };

  const accept = (ticket: OfficerTicket) => {
    try {
      if (ticket.assigneeId !== CURRENT_OFFICER.id || ticket.status !== 'Pending') {
        pushToast('Only tickets assigned to you and awaiting acceptance can be accepted.', 'error');
        return;
      }
      saveTicketProgress(ticket, { status: 'In Progress' });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: 'Ticket accepted',
        message: `${CURRENT_OFFICER.name} accepted this ticket and is working on it.`,
      });
      pushToast(`${ticket.id} accepted`, 'success');
    } catch (error) {
      pushToast(errorMessage(error, 'Could not accept this ticket.'), 'error');
    }
  };

  const updateStatus = (ticket: OfficerTicket, status: RecentTicketStatus, message: string) => {
    try {
      saveTicketProgress(ticket, {
        status,
        resolutionSummary: status === 'Resolved' ? message : undefined,
      });
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Campus Action Officer',
        type: 'action',
        action: status === 'Resolved' ? 'Resolved' : `Status changed to ${status}`,
        message: message || DEFAULT_STATUS_MESSAGE[status],
      });
      pushToast(`${ticket.id} marked ${status}`, 'success');
    } catch (error) {
      pushToast(errorMessage(error, 'Could not update the status.'), 'error');
    }
  };

  const addNote = (ticket: OfficerTicket, body: string): boolean => {
    try {
      addWorkNote({ ticketId: ticket.id, author: CURRENT_OFFICER.name, body });
      pushToast('Internal note added', 'info');
      return true;
    } catch (error) {
      pushToast(errorMessage(error, 'Could not save the work note.'), 'error');
      return false;
    }
  };

  if (ticketId) {
    return (
      <TicketWorkPage
        ticket={queue.find((ticket) => ticket.id === ticketId) ?? null}
        officerId={CURRENT_OFFICER.id}
        updates={communications.filter((entry) => entry.ticketId === ticketId)}
        notes={workNotes.filter((note) => note.ticketId === ticketId)}
        toasts={toasts}
        canAccept={can('ticket:self-assign')}
        canUpdateStatus={can('ticket:update-status')}
        canAddNotes={can('ticket:work-notes')}
        onBack={backToQueue}
        onAssignToMe={assignToMe}
        onAccept={accept}
        onUpdate={updateStatus}
        onAddNote={addNote}
      />
    );
  }

  const count = (key: QueueView) => queue.filter(MATCHES[key]).length;
  const rows = queue.filter(MATCHES[view]);
  const openTicket = (id: string) => navigate(`/officer/tickets/${encodeURIComponent(id)}`);
  const canAccept = can('ticket:self-assign');

  return (
    <DashboardLayout
      title="Action Queue"
      subtitle={`Campus Action Officer | ${CURRENT_OFFICER.campus} · ${CURRENT_OFFICER.department}`}
    >
      <div className="gh-section-head">
        <h2>Your campus department queue</h2>
      </div>

      <div className="gh-metrics">
        <StatTile title="Unassigned" value={count('unassigned')} icon={Inbox} tone="rose" />
        <StatTile
          title="In progress"
          value={queue.filter((t) => t.assigneeId === CURRENT_OFFICER.id && t.status === 'In Progress').length}
          icon={Play}
          tone="blue"
        />
        <StatTile
          title="Pending"
          value={queue.filter((t) => t.assigneeId === CURRENT_OFFICER.id && t.status === 'Pending').length}
          icon={Pause}
          tone="amber"
        />
        <StatTile title="Resolved" value={count('resolved')} icon={CircleCheck} tone="green" />
      </div>

      <div className="gh-card">
        <div className="gh-table-head">
          <h2>Tickets</h2>
          <span className="gh-muted" data-testid="officer-ticket-count">
            {rows.length} of {queue.length}
          </span>
        </div>

        <div className="co-tabs" role="group" aria-label="Filter the queue">
          {VIEWS.map(({ key, label }) => (
            <button
              type="button"
              key={key}
              className={`gh-btn-outline ${view === key ? 'selected' : ''}`}
              aria-pressed={view === key}
              data-testid={`queue-view-${key}`}
              onClick={() => setView(key)}
            >
              {label} ({count(key)})
            </button>
          ))}
        </div>

        <div className="gh-table-wrap">
          <table className="gh-table">
            <thead>
              <tr>
                <th>ID</th><th>Title</th><th>Priority</th><th>Status</th>
                <th>Reported By</th><th>Reported On</th><th>Assignee</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((ticket) => (
                <tr key={ticket.id} data-testid={`officer-row-${ticket.id}`}>
                  <td className="gh-id">{ticket.id}</td>
                  <td>
                    <button
                      type="button"
                      className="gh-ticket-link gh-ticket-link-title"
                      onClick={() => openTicket(ticket.id)}
                    >
                      {ticket.title}
                    </button>
                  </td>
                  <td>
                    <span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
                  </td>
                  <td>
                    <span className={statusClass(ticket.status)} data-testid={`officer-status-${ticket.id}`}>
                      {ticket.status}
                    </span>
                  </td>
                  <td className="gh-reporter">{ticket.reportedBy}</td>
                  <td className="gh-muted">{ticket.reportedOn}</td>
                  <td className="gh-assignee">
                    {TECHNICIANS.find((t) => t.id === ticket.assigneeId)?.name ?? 'Unassigned'}
                  </td>
                  <td className="gh-row-actions">
                    {canAccept && !ticket.assigneeId && (
                      <button
                        type="button"
                        className="gh-btn-primary"
                        data-testid={`queue-assign-${ticket.id}`}
                        aria-label={`Assign ticket ${ticket.id} to me`}
                        onClick={() => assignToMe(ticket)}
                      >
                        <UserRoundPlus size={13} aria-hidden="true" /> Assign to me
                      </button>
                    )}
                    {canAccept &&
                      ticket.assigneeId === CURRENT_OFFICER.id &&
                      ticket.status === 'Pending' && (
                        <button
                          type="button"
                          className="gh-btn-primary"
                          data-testid={`queue-accept-${ticket.id}`}
                          aria-label={`Accept ticket ${ticket.id}`}
                          onClick={() => accept(ticket)}
                        >
                          <Hand size={13} aria-hidden="true" /> Accept
                        </button>
                      )}
                    <button
                      type="button"
                      className="gh-btn-outline"
                      data-testid={`queue-open-${ticket.id}`}
                      aria-label={`Open ticket ${ticket.id}`}
                      onClick={() => openTicket(ticket.id)}
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {rows.length === 0 && <p className="gh-empty">No tickets in this view.</p>}
      </div>

      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};

export default CampusActionOfficer;
