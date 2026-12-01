import { useState, type Dispatch, type SetStateAction } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { Modal } from '../../components/Modal';
import { ToastStack } from '../../components/ToastStack';
import { TicketMovementList, TransferNotice } from '../../components/TicketMovementList';
import { TransferTicketDialog } from '../../components/TransferTicketDialog';
import type { TicketMovement } from '../../utils/ticketMovements';
import type { TicketEscalation } from '../../utils/ticketEscalations';
import { AttachmentList } from '../Requests/components/AttachmentList';
import type { Priority, Technician, Toast, TransferRequest } from '../../types';
import type { TicketCommunication } from '../../utils/ticketCommunications';
import type { OfficerTicket } from '../../utils/ticketProgress';
import { statusLabel } from '../CampusActionOfficer/officerStatus';
import { TicketDetailsSection } from '../../components/TicketDetailsSection';

interface RecentTicketDetailsPageProps {
  ticket: OfficerTicket | null;
  /** The real people this ticket can be assigned to, as the server reports them. */
  technicians?: Technician[];
  escalation: TicketEscalation | null;
  escalationError: string | null;
  comments: TicketCommunication[];
  comment: string;
  setComment: Dispatch<SetStateAction<string>>;
  toasts: Toast[];
  onBack: () => void;
  onRecordAction: (ticketId: string, action: string, comment: string) => boolean;
  onAssign: (ticketId: string, technicianId: string) => void;
  onEscalate: (ticketId: string) => void;
  onChangePriority: (ticketId: string, priority: Priority) => void;
  onTransfer: (ticketId: string, request: TransferRequest) => void;
  /** Only supervisors and administrators may transfer tickets. */
  canTransfer?: boolean;
  movements?: TicketMovement[];
  /** True while the ticket is being fetched, so the page does not say it is missing. */
  loading?: boolean;
  isAdministrator?: boolean;
}

export const RecentTicketDetailsPage = ({
  ticket,
  technicians = [],
  escalation,
  escalationError,
  comments,
  comment,
  setComment,
  toasts,
  onBack,
  onRecordAction,
  onAssign,
  onEscalate,
  onChangePriority,
  onTransfer,
  canTransfer = true,
  movements = [],
  loading = false,
  isAdministrator = false,
}: RecentTicketDetailsPageProps) => {
  const [transferOpen, setTransferOpen] = useState(false);
  const [tierInfoOpen, setTierInfoOpen] = useState(false);
  const [showTierInfoButton, setShowTierInfoButton] = useState(false);

  if (!ticket && loading) {
    return (
      <DashboardLayout title="Ticket details">
        <p className="gh-empty" role="status">
          Loading the ticket…
        </p>
      </DashboardLayout>
    );
  }

  if (!ticket) {
    return (
      <DashboardLayout title="Ticket not found">
        <div className="gh-card">
          <p className="gh-empty">This ticket could not be found.</p>
          <button type="button" className="gh-btn-outline" onClick={onBack}>
            Back to dashboard
          </button>
        </div>
        <ToastStack toasts={toasts} />
      </DashboardLayout>
    );
  }

  const runAction = (action: string, callback: () => void) => {
    if (!comment.trim()) return;
    if (onRecordAction(ticket.id, action, comment)) {
      callback();
      setComment('');
    }
  };

  return (
    <DashboardLayout title="Ticket details" note="Recent ticket overview">
      <div className="sd-page" />
      <div className="gh-section-head">
        <h2>Ticket details</h2>
        <button type="button" className="gh-btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      </div>

      <article className="gh-card gh-incident-detail-page co-dashboard-ticket-detail" data-testid="recent-ticket-page">
        <div className="co-ticket-main">
        <div className="co-ticket-heading">
          <span className="gh-modal-eyebrow co-ticket-tag">Ticket</span>
          <h3 className="co-ticket-number">{ticket.id}</h3>
        </div>

        <p className="co-ticket-title">
          <span className="co-ticket-title-label">Ticket title</span>
          <span className="co-ticket-title-text">{ticket.title}</span>
        </p>

        <dl className="co-ticket-summary-grid">
          <div><dt>Department</dt><dd>{ticket.department}</dd></div>
          <div><dt>Campus</dt><dd>{ticket.campus}</dd></div>
          <div>
            <dt>Priority</dt>
            <dd><span className={`gh-badge ${ticket.priority.toLowerCase()}`}>{ticket.priority}</span></dd>
          </div>
          <div><dt>Status</dt><dd>{statusLabel(ticket.status, ticket.closed)}</dd></div>
          <div>
            <dt>Escalation</dt>
            <dd>{escalation?.currentTier ? `Tier ${escalation.currentTier}` : 'Not escalated'}</dd>
          </div>
          <div><dt>Reported By</dt><dd>{ticket.reportedBy}</dd></div>
          <div><dt>Reported On</dt><dd>{ticket.reportedOn}</dd></div>
          <div>
            <dt>Assignee</dt>
            <dd>{technicians.find((technician) => technician.id === ticket.assigneeId)?.name ?? 'Unassigned'}</dd>
          </div>
        </dl>

        <section className="gh-detail-actions co-escalation-panel" aria-label="Automatic escalation">
          <div className="co-escalation-header">
            <h4>Automatic escalation</h4>
            <span
              className={`co-tier-badge tier-${escalation?.currentTier ?? 0}`}
              data-testid={`ticket-escalation-tier-${ticket.id}`}
            >
              {escalation?.currentTier ? `Tier ${escalation.currentTier}` : 'Not escalated'}
            </span>
          </div>
          <p className="co-hint">
            Unresolved tickets advance at 1×, 2× and 3× their configured SLA target during school working hours.
          </p>
          {escalationError && <p className="co-escalation-error" role="alert">{escalationError}</p>}
          <section aria-label="Escalation history" data-testid={`ticket-escalation-history-${ticket.id}`}>
            <h5>Escalation history</h5>
            {!escalation || escalation.history.length === 0 ? (
              <p className="co-hint">No escalation events recorded.</p>
            ) : (
              <ol className="co-escalation-history">
                {escalation.history.map((event) => (
                  <li key={`${event.tier}-${event.occurredAt}`}>
                    <strong>Tier {event.tier}</strong>
                    <span>{event.reason}</span>
                    <time dateTime={event.occurredAt}>
                      {new Date(event.occurredAt).toLocaleString()}
                    </time>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </section>

        {ticket.status === 'Resolved' && ticket.resolutionSummary && (
          <section className="co-resolution" aria-label="Resolution">
            <h4>How this was resolved</h4>
            <p data-testid="resolution-summary">{ticket.resolutionSummary}</p>
          </section>
        )}

        <TransferNotice movements={movements} />

        {ticket.description && (
          <section className="gh-ticket-description" aria-label="Ticket description">
            <h4>Description</h4>
            <p>{ticket.description}</p>
          </section>
        )}

        <TicketDetailsSection
          ticketNumber={ticket.id}
          withoutDescription={Boolean(ticket.description)}
        />

        <section className="gh-ticket-description att-scope" aria-label="Attachments">
          <h4>Attachments</h4>
          <AttachmentList
            ticketNumber={ticket.id}
            emptyLabel="No files were attached to this ticket."
          />
        </section>
        </div>
        
        <aside className="co-ticket-side">
        <section className="gh-detail-actions" aria-label="Ticket actions">
          <h4>Actions</h4>
          <div className="gh-detail-action-group">
            <label htmlFor={`ticket-action-comment-${ticket.id}`}>
              Comment explaining this action
            </label>
            <textarea
              id={`ticket-action-comment-${ticket.id}`}
              className="gh-action-comment"
              data-testid={`ticket-action-comment-${ticket.id}`}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
              placeholder="Explain why you are taking this action..."
              rows={3}
            />
          </div>
          <div className="gh-detail-action-group">
            <h5>Assign to technical team</h5>
            <div className="gh-detail-action-buttons">
              {technicians.map((technician) => (
                <button
                  type="button"
                  key={technician.id}
                  className={`gh-btn-outline ${ticket.assigneeId === technician.id ? 'selected' : ''}`}
                  data-testid={`detail-assign-ticket-${ticket.id}-${technician.id}`}
                  aria-pressed={ticket.assigneeId === technician.id}
                  disabled={!comment.trim()}
                  onClick={() =>
                    runAction(`Assigned to ${technician.name}`, () => onAssign(ticket.id, technician.id))
                  }
                >
                  {technician.name}
                </button>
              ))}
            </div>
          </div>

          <div className="gh-detail-action-buttons">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <button
                type="button"
                className="gh-btn-outline danger"
                data-testid={`detail-escalate-ticket-${ticket.id}`}
                disabled={(escalation?.currentTier ?? 0) >= 3 || ticket.escalated || !comment.trim()}
                onClick={() =>
                  runAction('Escalated', () => {
                    onEscalate(ticket.id);
                    setShowTierInfoButton(true);
                  })
                }
              >
                {ticket.escalated || (escalation?.currentTier ?? 0) >= 3
                  ? 'Already at Tier 3'
                  : 'Escalate to Tier 3'}
              </button>
              {showTierInfoButton && (
                <button
                  type="button"
                  className="gh-btn-outline"
                  aria-label="View Tier 3 escalation recipients"
                  onClick={() => setTierInfoOpen(true)}
                >
                  i
                </button>
              )}
            </span>
            {canTransfer && (
              <button
                type="button"
                className={isAdministrator ? 'gh-btn-primary admin-transfer-button' : 'gh-btn-outline'}
                data-testid={`detail-transfer-ticket-${ticket.id}`}
                onClick={() => setTransferOpen(true)}
              >
                Transfer
              </button>
            )}
          </div>
          <Modal
            open={tierInfoOpen}
            onClose={() => setTierInfoOpen(false)}
            title="TIER 3 – EXECUTIVE"
          >
            <ul>
              <li>Department Head</li>
              <li>System Administrator</li>
            </ul>
          </Modal>

          <div className="gh-detail-action-group">
            <label htmlFor={`detail-ticket-priority-${ticket.id}`}>Change priority</label>
            <select
              id={`detail-ticket-priority-${ticket.id}`}
              className="gh-select"
              data-testid={`detail-ticket-priority-${ticket.id}`}
              value={ticket.priority}
              disabled={!comment.trim()}
              onChange={(event) => {
                const priority = event.currentTarget.value as Priority;
                runAction(`Priority changed to ${priority}`, () => onChangePriority(ticket.id, priority));
              }}
            >
              {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                <option key={priority} value={priority}>{priority}</option>
              ))}
            </select>
          </div>
        </section>

        <section className="gh-action-history" aria-label="Ticket comments and feedback">
          <h4>Comments and feedback</h4>
          {comments.length === 0 ? (
            <p>No comments or feedback yet.</p>
          ) : (
            <ul>
              {comments.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.author} · {entry.action}</strong>
                  <p>{entry.message}</p>
                  <time dateTime={entry.createdAt}>{new Date(entry.createdAt).toLocaleString()}</time>
                </li>
              ))}
            </ul>
          )}
        </section>
        <TicketMovementList movements={movements} />
        </aside>
      </article>
      {transferOpen && (
        <TransferTicketDialog
          ticketId={ticket.id}
          currentDepartment={ticket.department}
          currentCampus={ticket.campus}
          onCancel={() => setTransferOpen(false)}
          onSubmit={(request) => {
            onTransfer(ticket.id, request);
            setTransferOpen(false);
          }}
        />
      )}
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
