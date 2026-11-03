import { ArrowLeft } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { TECHNICIANS } from '../../data/mockData';
import type { RecentTicketStatus, Toast } from '../../types';
import type { OfficerTicket } from '../../utils/ticketProgress';
import type { TicketRoutingSummary } from '../../utils/ticketRouting';
import type { TicketCommunication } from '../../utils/ticketCommunications';
import type { WorkNote } from '../../utils/workNotes';
import { statusClass, statusLabel } from './officerStatus';
import { StatusControls } from './StatusControls';
import { WorkNotesPanel } from './WorkNotesPanel';

interface TicketWorkPageProps {
  ticket: OfficerTicket | null;
  routing: TicketRoutingSummary | null;
  officerId: string;
  updates: TicketCommunication[];
  notes: WorkNote[];
  toasts: Toast[];
  canAccept: boolean;
  canUpdateStatus: boolean;
  canAddNotes: boolean;
  onBack: () => void;
  onAssignToMe: (ticket: OfficerTicket) => void;
  onAccept: (ticket: OfficerTicket) => void;
  onUpdate: (
    ticket: OfficerTicket,
    status: RecentTicketStatus,
    message: string
  ) => Promise<string | null>;
  onAddNote: (ticket: OfficerTicket, body: string) => boolean;
}

export const TicketWorkPage = ({
  ticket,
  routing,
  officerId,
  updates,
  notes,
  toasts,
  canAccept,
  canUpdateStatus,
  canAddNotes,
  onBack,
  onAssignToMe,
  onAccept,
  onUpdate,
  onAddNote,
}: TicketWorkPageProps) => {
  if (!ticket) {
    return (
      <DashboardLayout title="Ticket not found" subtitle="Campus Action Officer | Action queue">
        <div className="co-page" />
        <div className="gh-card">
          <p className="gh-empty">This ticket is not in your campus department queue.</p>
          <button type="button" className="co-back" onClick={onBack}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to queue
          </button>
        </div>
        <ToastStack toasts={toasts} />
      </DashboardLayout>
    );
  }

  const assigneeName = TECHNICIANS.find((t) => t.id === ticket.assigneeId)?.name;

  return (
    <DashboardLayout title="Ticket details" subtitle="Campus Action Officer | Ticket view">
      <div className="co-page" />
      <div className="gh-section-head">
        <h2>Ticket details</h2>
        <button type="button" className="co-back" onClick={onBack}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to queue
        </button>
      </div>

      <article className="gh-card gh-incident-detail-page" data-testid="officer-ticket-page">
        <div className="gh-modal-head">
          <div>
            <span className="gh-modal-eyebrow">Ticket</span>
            <h3>{ticket.id}</h3>
          </div>
        </div>

        <p className="gh-modal-title">{ticket.title}</p>

        <dl className="gh-modal-grid">
          <div><dt>Department</dt><dd>{ticket.department}</dd></div>
          <div><dt>Campus</dt><dd>{ticket.campus}</dd></div>
          <div>
            <dt>Priority</dt>
            <dd><span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd><span className={statusClass(ticket.status)} data-testid="ticket-status">{statusLabel(ticket.status)}</span></dd>
          </div>
          <div><dt>Reported By</dt><dd>{ticket.reportedBy}</dd></div>
          <div><dt>Reported On</dt><dd>{ticket.reportedOn}</dd></div>
          <div>
            <dt>Assigned or suggested resolver</dt>
            <dd data-testid={`ticket-resolver-${ticket.id}`}>
              {routing?.resolverName ?? assigneeName ?? 'No eligible resolver'}
              {routing && <span className={`co-routing-state ${routing.state.toLowerCase()}`}>{routing.state}</span>}
            </dd>
          </div>
          <div className="co-routing-reason-field">
            <dt>Routing reason</dt>
            <dd data-testid={`ticket-routing-reason-${ticket.id}`}>
              {routing?.reason ?? 'No eligible resolver is available for this ticket.'}
            </dd>
          </div>
        </dl>

        <section className="gh-ticket-description" aria-label="Ticket description">
          <h4>Description</h4>
          <p>{ticket.description}</p>
        </section>

        {ticket.status === 'Resolved' && ticket.resolutionSummary && (
          <section className="co-resolution" aria-label="Resolution summary">
            <h4>How this was resolved</h4>
            <p data-testid="resolution-summary">{ticket.resolutionSummary}</p>
          </section>
        )}

        <StatusControls
          key={`${ticket.id}-${ticket.status}-${ticket.assigneeId ?? ''}`}
          ticketId={ticket.id}
          status={ticket.status}
          assigneeName={assigneeName}
          heldByMe={ticket.assigneeId === officerId}
          canAccept={canAccept}
          canUpdateStatus={canUpdateStatus}
          onAssignToMe={() => onAssignToMe(ticket)}
          onAccept={() => onAccept(ticket)}
          onUpdate={(status, message) => onUpdate(ticket, status, message)}
        />

        <section className="gh-action-history" aria-label="Progress updates">
          <h4>Progress updates <span className="co-visibility">Visible to requesters</span></h4>
          {updates.length === 0 ? (
            <p>No updates yet.</p>
          ) : (
            <ul>
              {updates.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.author} · {entry.action}</strong>
                  <p>{entry.message}</p>
                  <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
        </section>

        <WorkNotesPanel
          ticketId={ticket.id}
          notes={notes}
          canAdd={canAddNotes}
          onAdd={(body) => onAddNote(ticket, body)}
        />
      </article>
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
