import { ArrowLeft } from 'lucide-react';
import { EscalateControl } from '../../components/EscalateControl';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import type { RecentTicketStatus, Toast } from '../../types';
import type { TicketRoutingSummary } from '../../utils/ticketRouting';
import type { OfficerQueueRow, OfficerWorkNote } from './officerQueue';
import { statusClass, statusLabel } from './officerStatus';
import { StatusControls } from './StatusControls';
import { WorkNotesPanel } from './WorkNotesPanel';
import { AttachmentList } from '../Requests/components/AttachmentList';
import { TicketDetailsSection } from '../../components/TicketDetailsSection';

interface TicketWorkPageProps {
  ticket: OfficerQueueRow | null;
  routing: TicketRoutingSummary | null;
  heldByMe: boolean;
  awaitingAcceptance: boolean;
  notes: OfficerWorkNote[];
  notesLoading: boolean;
  notesError?: string;
  toasts: Toast[];
  canAccept: boolean;
  canUpdateStatus: boolean;
  canAddNotes: boolean;
  onBack: () => void;
  onAssignToMe: (ticket: OfficerQueueRow) => void;
  onAccept: (ticket: OfficerQueueRow) => void;
  onUpdate: (
    ticket: OfficerQueueRow,
    status: RecentTicketStatus,
    message: string
  ) => Promise<string | null>;
  onAddNote: (ticket: OfficerQueueRow, body: string) => Promise<boolean>;
}

export const TicketWorkPage = ({
  ticket,
  routing,
  heldByMe,
  awaitingAcceptance,
  notes,
  notesLoading,
  notesError,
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
      <DashboardLayout title="Ticket not found" note="Action queue">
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

  const assigneeName = ticket.assigneeName;

  return (
    <DashboardLayout title="Ticket details" note="Ticket view">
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
            <dd>
              {ticket.priority ? (
                <span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span>
              ) : (
                <span className="gh-muted">Service request</span>
              )}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <span className={statusClass(ticket.status)} data-testid="ticket-status">
                {statusLabel(ticket.status, ticket.closed)}
              </span>
            </dd>
          </div>
          <div><dt>Reported By</dt><dd>{ticket.reportedBy}</dd></div>
          <div><dt>Reported On</dt><dd>{ticket.reportedOn}</dd></div>
          <div><dt>Location</dt><dd>{ticket.location || 'Not recorded'}</dd></div>
          <div>
            <dt>Category</dt>
            <dd>{[ticket.category, ticket.subcategory].filter(Boolean).join(' · ') || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Assigned or suggested resolver</dt>
            <dd data-testid={`ticket-resolver-${ticket.id}`}>
              {routing?.resolverName ?? assigneeName ?? 'No eligible resolver'}
              {routing && routing.resolverName && (
                <span className={`co-routing-state ${routing.state.toLowerCase()}`}>{routing.state}</span>
              )}
            </dd>
          </div>
          <div className="co-routing-reason-field">
            <dt>Routing reason</dt>
            <dd data-testid={`ticket-routing-reason-${ticket.id}`}>
              {routing?.reason ?? 'No eligible resolver is available for this ticket.'}
            </dd>
          </div>
        </dl>

        {ticket.description && (
          <section className="gh-ticket-description" aria-label="Ticket description">
            <h4>Description</h4>
            <p>{ticket.description}</p>
          </section>
        )}

        <TicketDetailsSection
          ticketNumber={ticket.id}
          withoutDescription={Boolean(ticket.description)}
          hideEmailIcon
        />

        {ticket.resolutionSummary && (
          <section className="co-resolution" aria-label="Resolution summary">
            <h4>How this was resolved</h4>
            <p data-testid="resolution-summary">{ticket.resolutionSummary}</p>
          </section>
        )}
          <section className="gh-ticket-description att-scope" aria-label="Attachments">
          <h4>Attachments</h4>
          <AttachmentList
            ticketNumber={ticket.id}
            emptyLabel="No files were attached to this ticket."
          />
        </section>

        <StatusControls
          key={`${ticket.id}-${ticket.status}-${ticket.assigneeId ?? ''}-${awaitingAcceptance}`}
          ticketId={ticket.id}
          status={ticket.status}
          assigneeName={assigneeName}
          heldByMe={heldByMe}
          awaitingAcceptance={awaitingAcceptance}
          canAccept={canAccept}
          canUpdateStatus={canUpdateStatus}
          onAssignToMe={() => onAssignToMe(ticket)}
          onAccept={() => onAccept(ticket)}
          onUpdate={(status, message) => onUpdate(ticket, status, message)}
        />
        {ticket.priority && ticket.status !== 'Resolved' && !ticket.closed && (
          <EscalateControl key={ticket.id} ticketNumber={ticket.id} />
        )}
        <WorkNotesPanel
          ticketId={ticket.id}
          notes={notes}
          canAdd={canAddNotes}
          loading={notesLoading}
          error={notesError}
          onAdd={(body) => onAddNote(ticket, body)}
        />
      </article>
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
