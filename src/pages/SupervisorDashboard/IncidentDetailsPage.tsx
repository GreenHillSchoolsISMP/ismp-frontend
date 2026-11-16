import { useState, type Dispatch, type SetStateAction } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { TicketMovementList, TransferNotice } from '../../components/TicketMovementList';
import { TransferTicketDialog } from '../../components/TransferTicketDialog';
import { DEFAULT_CAMPUS, TECHNICIANS } from '../../data/mockData';
import type { TicketMovement } from '../../utils/ticketMovements';
import type { Incident, Priority, Toast, TransferRequest } from '../../types';
import type { TicketCommunication } from '../../utils/ticketCommunications';

interface IncidentDetailsPageProps {
  incident: Incident | null;
  comments: TicketCommunication[];
  comment: string;
  setComment: Dispatch<SetStateAction<string>>;
  toasts: Toast[];
  onBack: () => void;
  onRecordAction: (ticketId: string, action: string, comment: string) => boolean;
  onEscalate: (id: string) => void;
  onReview: (id: string) => void;
  onApproveExpenditure: (id: string) => void;
  onReassign: (id: string, technicianId: string) => void;
  onChangePriority: (id: string, priority: Priority) => void;
  onTransfer: (id: string, request: TransferRequest) => void;
  /** Only supervisors and administrators may transfer tickets. */
  canTransfer?: boolean;
  movements?: TicketMovement[];
}

export const IncidentDetailsPage = ({
  incident,
  comments,
  comment,
  setComment,
  toasts,
  onBack,
  onRecordAction,
  onEscalate,
  onReview,
  onApproveExpenditure,
  onReassign,
  onChangePriority,
  onTransfer,
  canTransfer = true,
  movements = [],
}: IncidentDetailsPageProps) => {
  const [transferOpen, setTransferOpen] = useState(false);

  if (!incident) {
    return (
      <DashboardLayout title="Incident not found">
        <div className="gh-card">
          <p className="gh-empty">This incident could not be found.</p>
          <button type="button" className="gh-btn-outline" onClick={onBack}>
            Back to incidents
          </button>
        </div>
        <ToastStack toasts={toasts} />
      </DashboardLayout>
    );
  }

  const submitAction = (action: string, callback: () => void) => {
    const actionComment = comment.trim() || 'No additional comment provided.';
    if (onRecordAction(incident.id, action, actionComment)) {
      callback();
      setComment('');
    }
  };

  return (
    <DashboardLayout
      title="Incident details"
      note="Incident overview and actions"
    >
      <div className="sd-page" />
      <div className="gh-section-head">
        <h2>Incident details</h2>
        <button type="button" className="gh-btn-outline" onClick={onBack}>
          Back to incidents
        </button>
      </div>

      <article className="gh-card gh-incident-detail-page" data-testid="incident-page">
        <div className="gh-modal-head">
          <div>
            <span className="gh-modal-eyebrow">Incident</span>
            <h3>{incident.id}</h3>
          </div>
        </div>

        <p className="gh-modal-title">{incident.title}</p>

        <dl className="gh-modal-grid">
          <div>
            <dt>Department</dt>
            <dd>{incident.department}</dd>
          </div>
          <div>
            <dt>Campus</dt>
            <dd>{incident.campus ?? DEFAULT_CAMPUS}</dd>
          </div>
          <div>
            <dt>Priority</dt>
            <dd>
              <span className={`gh-badge ${incident.priority.toLowerCase()}`}>
                {incident.priority}
              </span>
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <span className={`gh-sla ${incident.sla.toLowerCase().replace(' ', '-')}`}>
                {incident.sla}
              </span>
            </dd>
          </div>
          <div>
            <dt>Reported</dt>
            <dd>{incident.opened}</dd>
          </div>
          <div>
            <dt>Assignee</dt>
            <dd>
              {TECHNICIANS.find((technician) => technician.id === incident.assigneeId)?.name
                ?? 'Unassigned'}
            </dd>
          </div>
        </dl>

        <TransferNotice movements={movements} />

        <section className="gh-detail-actions" aria-label="Incident actions">
          <h4>Actions</h4>
          <div className="gh-detail-action-group">
            <label htmlFor={`incident-action-comment-${incident.id}`}>
              Optional comment explaining this action
            </label>
            <textarea
              id={`incident-action-comment-${incident.id}`}
              className="gh-action-comment"
              data-testid={`incident-action-comment-${incident.id}`}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
              placeholder="Add context for this action (optional)..."
              rows={3}
            />
          </div>
          <div className="gh-detail-action-buttons">
            {(incident.sla === 'At Risk' || incident.sla === 'Breached') && (
              <button
                type="button"
                className="gh-btn-outline danger"
                data-testid={`detail-escalate-${incident.id}`}
                onClick={() => submitAction('Escalated', () => onEscalate(incident.id))}
              >
                Escalate
              </button>
            )}
            {incident.sla === 'Needs Review' && (
              <button
                type="button"
                className="gh-btn-outline"
                data-testid={`detail-review-${incident.id}`}
                onClick={() => submitAction('Reviewed', () => onReview(incident.id))}
              >
                Review
              </button>
            )}
            <button
              type="button"
              className="gh-btn-outline"
              data-testid={`detail-approve-expenditure-${incident.id}`}
              onClick={() =>
                submitAction('Expenditure approved', () => onApproveExpenditure(incident.id))
              }
            >
              Approve Expenditure
            </button>
            {canTransfer && (
              <button
                type="button"
                className="gh-btn-outline"
                data-testid={`detail-transfer-${incident.id}`}
                onClick={() => setTransferOpen(true)}
              >
                Transfer
              </button>
            )}
          </div>

          <div className="gh-detail-action-group">
            <h5>Reassign to</h5>
            <div className="gh-detail-action-buttons">
              {TECHNICIANS.length === 0 ? (
                <p className="gh-empty">
                  No campus action officers are configured yet.
                </p>
              ) : TECHNICIANS.map((technician) => (
                <button
                  type="button"
                  key={technician.id}
                  className={`gh-btn-outline ${incident.assigneeId === technician.id ? 'selected' : ''}`}
                  data-testid={`detail-reassign-${incident.id}-${technician.id}`}
                  aria-pressed={incident.assigneeId === technician.id}
                  onClick={() =>
                    submitAction(`Reassigned to ${technician.name}`, () =>
                      onReassign(incident.id, technician.id)
                    )
                  }
                >
                  {technician.name}
                </button>
              ))}
            </div>
          </div>

          <div className="gh-detail-action-group">
            <label htmlFor={`detail-priority-${incident.id}`}>Change priority</label>
            <select
              id={`detail-priority-${incident.id}`}
              className="gh-select"
              data-testid={`detail-priority-${incident.id}`}
              value={incident.priority}
              onChange={(event) => {
                const priority = event.currentTarget.value as Priority;
                submitAction(`Priority changed to ${priority}`, () =>
                  onChangePriority(incident.id, priority)
                );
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
                  <time dateTime={entry.createdAt}>
                    {new Date(entry.createdAt).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
        <TicketMovementList movements={movements} />
      </article>
      {transferOpen && (
        <TransferTicketDialog
          ticketId={incident.id}
          currentDepartment={incident.department}
          currentCampus={incident.campus ?? DEFAULT_CAMPUS}
          onCancel={() => setTransferOpen(false)}
          onSubmit={(request) => {
            onTransfer(incident.id, request);
            setTransferOpen(false);
          }}
        />
      )}
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
