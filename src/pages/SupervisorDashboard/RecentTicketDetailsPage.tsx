import { useState, type Dispatch, type SetStateAction } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { TicketMovementList, TransferNotice } from '../../components/TicketMovementList';
import { TransferTicketDialog } from '../../components/TransferTicketDialog';
import { TECHNICIANS } from '../../data/mockData';
import type { TicketMovement } from '../../utils/ticketMovements';
import type { Priority, RecentTicket, Toast, TransferRequest } from '../../types';
import type { TicketCommunication } from '../../utils/ticketCommunications';

interface RecentTicketDetailsPageProps {
  ticket: RecentTicket | null;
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
}

export const RecentTicketDetailsPage = ({
  ticket,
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
}: RecentTicketDetailsPageProps) => {
  const [transferOpen, setTransferOpen] = useState(false);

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
    <DashboardLayout title="Ticket details" subtitle="Supervisor | Recent ticket overview">
      <div className="gh-section-head">
        <h2>Ticket details</h2>
        <button type="button" className="gh-btn-outline" onClick={onBack}>
          Back to dashboard
        </button>
      </div>

      <article className="gh-card gh-incident-detail-page" data-testid="recent-ticket-page">
        <div className="gh-modal-head">
          <div>
            <span className="gh-modal-eyebrow">Recent ticket</span>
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
          <div><dt>Status</dt><dd>{ticket.status}</dd></div>
          <div><dt>Escalation</dt><dd>{ticket.escalated ? 'Escalated' : 'Not escalated'}</dd></div>
          <div><dt>Reported By</dt><dd>{ticket.reportedBy}</dd></div>
          <div><dt>Reported On</dt><dd>{ticket.reportedOn}</dd></div>
          <div>
            <dt>Assignee</dt>
            <dd>{TECHNICIANS.find((technician) => technician.id === ticket.assigneeId)?.name ?? 'Unassigned'}</dd>
          </div>
        </dl>

        <TransferNotice movements={movements} />

        <section className="gh-ticket-description" aria-label="Ticket description">
          <h4>Description</h4>
          <p>{ticket.description}</p>
        </section>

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
              {TECHNICIANS.map((technician) => (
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
            <button
              type="button"
              className="gh-btn-outline danger"
              data-testid={`detail-escalate-ticket-${ticket.id}`}
              disabled={ticket.escalated || !comment.trim()}
              onClick={() => runAction('Escalated', () => onEscalate(ticket.id))}
            >
              {ticket.escalated ? 'Already escalated' : 'Escalate'}
            </button>
            {canTransfer && (
              <button
                type="button"
                className="gh-btn-outline"
                data-testid={`detail-transfer-ticket-${ticket.id}`}
                onClick={() => setTransferOpen(true)}
              >
                Transfer
              </button>
            )}
          </div>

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
