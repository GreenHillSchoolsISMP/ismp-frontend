import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { ToastStack } from '../../components/ToastStack';
import { TicketMovementList, TransferNotice } from '../../components/TicketMovementList';
import { TransferTicketDialog } from '../../components/TransferTicketDialog';
import { NO_CAMPUS } from '../../utils/campus';
import { toApiError } from '../../api/client';
import { AttachmentList } from '../Requests/components/AttachmentList';
import {
  addNote,
  fetchEligibleTechnicians,
  fetchNotes,
  type EligibleTechnician,
  type WorkNote,
} from '../../api/supervisorActions';
import type { TicketMovement } from '../../utils/ticketMovements';
import type { Incident, Priority, Toast, TransferRequest } from '../../types';
import type { TicketCommunication } from '../../utils/ticketCommunications';
import { TicketDetailsSection } from '../../components/TicketDetailsSection';

interface IncidentDetailsPageProps {
  incident: Incident | null;
  /** Browser-only history, still used by Review and Transfer. */
  comments: TicketCommunication[];
  /** The reason typed for the next action. */
  comment: string;
  setComment: Dispatch<SetStateAction<string>>;
  toasts: Toast[];
  onBack: () => void;
  onRecordAction: (ticketId: string, action: string, comment: string) => boolean;
  /** These three call the server and say whether they worked. */
  onEscalate: (id: string, reason: string) => Promise<boolean>;
  onReassign: (id: string, technicianId: string, reason: string) => Promise<boolean>;
  onChangePriority: (id: string, priority: Priority, reason: string) => Promise<boolean>;
  onReview: (id: string) => void;
  /** Calls the server; `false` keeps the dialog open. */
  onTransfer: (id: string, request: TransferRequest) => void | boolean | Promise<boolean>;
  /** Only supervisors, heads and administrators may transfer tickets. */
  canTransfer?: boolean;
  /** Assign a ticket nobody holds. */
  canAssign?: boolean;
  /** Move a ticket from one officer to another. */
  canReassign?: boolean;
  /** Move an escalated ticket to any officer (the administrator). */
  canReassignEscalated?: boolean;
  canChangePriority?: boolean;
  canEscalate?: boolean;
  canAddNotes?: boolean;
  isAdministrator?: boolean;
  movements?: TicketMovement[];
  /** True while the incident is being fetched, so the page does not say it is missing. */
  loading?: boolean;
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
  onReassign,
  onChangePriority,
  onTransfer,
  canTransfer = true,
  canAssign = false,
  canReassign = false,
  canReassignEscalated = false,
  canChangePriority = false,
  canEscalate = false,
  canAddNotes = false,
  isAdministrator = false,
  movements = [],
  loading = false,
}: IncidentDetailsPageProps) => {
  const [transferOpen, setTransferOpen] = useState(false);
  const [reasonError, setReasonError] = useState('');
  const [busy, setBusy] = useState(false);

  const [technicians, setTechnicians] = useState<EligibleTechnician[]>([]);
  const [technicianError, setTechnicianError] = useState('');
  const [selectedTechnician, setSelectedTechnician] = useState('');

  const [notes, setNotes] = useState<WorkNote[]>([]);
  const [notesError, setNotesError] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [noteSaving, setNoteSaving] = useState(false);

  const incidentId = incident?.id;
  const assigneeId = incident?.assigneeId;
  // A ticket nobody holds is "assigned"; one somebody holds is "reassigned".
  const mayChangeAssignee = assigneeId
    ? canReassign || (canReassignEscalated && Boolean(incident?.escalated))
    : canAssign;
  const showPlace = canReassignEscalated && Boolean(incident?.escalated);

  useEffect(() => {
    if (!incidentId || !mayChangeAssignee) return;
    let active = true;
    fetchEligibleTechnicians(incidentId)
      .then((list) => {
        if (!active) return;
        setTechnicians(list);
        setTechnicianError('');
      })
      .catch((error: unknown) => {
        if (active) setTechnicianError(toApiError(error).message);
      });
    return () => {
      active = false;
    };
  }, [incidentId, mayChangeAssignee, assigneeId]);

  useEffect(() => {
    if (!incidentId) return;
    let active = true;
    fetchNotes(incidentId)
      .then((list) => {
        if (!active) return;
        setNotes(list);
        setNotesError('');
      })
      .catch((error: unknown) => {
        if (active) setNotesError(toApiError(error).message);
      });
    return () => {
      active = false;
    };
  }, [incidentId]);

  if (!incident && loading) {
    return (
      <DashboardLayout title="Incident details">
        <p className="gh-empty" role="status">
          Loading the incident…
        </p>
      </DashboardLayout>
    );
  }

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

  /** Review and Transfer still keep a browser-only record. */
  const submitAction = (action: string, callback: () => void) => {
    const actionComment = comment.trim() || 'No additional comment provided.';
    if (onRecordAction(incident.id, action, actionComment)) {
      callback();
      setComment('');
    }
  };

  /** Reassign, priority and escalate go to the server and need a reason. */
  const runServerAction = async (action: (reason: string) => Promise<boolean>) => {
    const reason = comment.trim();
    if (!reason) {
      setReasonError('Enter a reason first. It is recorded with this action.');
      return;
    }
    setReasonError('');
    setBusy(true);
    try {
      if (await action(reason)) setComment('');
    } finally {
      setBusy(false);
    }
  };

  const saveNote = async (event: React.FormEvent) => {
    event.preventDefault();
    const body = noteDraft.trim();
    if (!body) return;
    setNoteSaving(true);
    try {
      const saved = await addNote(incident.id, body);
      setNotes((current) => [...current, saved]);
      setNoteDraft('');
      setNotesError('');
    } catch (error) {
      setNotesError(toApiError(error).message);
    } finally {
      setNoteSaving(false);
    }
  };

  const assigneeName =
    incident.assigneeName ??
    technicians.find((item) => String(item.technician_id) === incident.assigneeId)?.name ??
    (incident.assigneeId ? `User ${incident.assigneeId}` : 'Unassigned');

  // Do not offer the person who already holds the ticket.
  const choices = technicians.filter(
    (item) => String(item.technician_id) !== incident.assigneeId
  );
  const assignLabel = incident.assigneeId ? 'Reassign' : 'Assign';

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

      <article className="gh-card gh-incident-detail-page co-dashboard-ticket-detail" data-testid="incident-page">
        <div className="co-ticket-main">
        <div className="co-ticket-heading">
          <span className="gh-modal-eyebrow co-ticket-tag">Ticket</span>
          <h3 className="co-ticket-number">{incident.id}</h3>
        </div>

        <p className="co-ticket-title">
          <span className="co-ticket-title-label">Incident title</span>
          <span className="co-ticket-title-text">{incident.title}</span>
        </p>

        <dl className="co-ticket-summary-grid">
          <div>
            <dt>Department</dt>
            <dd>{incident.department}</dd>
          </div>
          <div>
            <dt>Campus</dt>
            <dd>{incident.campus ?? NO_CAMPUS}</dd>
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
            <dd>{assigneeName}</dd>
          </div>
        </dl>

        <TransferNotice movements={movements} />

        <TicketDetailsSection ticketNumber={incident.id} />
        </div>

        <aside className="co-ticket-side">
        <section className="gh-detail-actions" aria-label="Incident actions">
          <h4>Actions</h4>
          <div className="gh-detail-action-group">
            <label htmlFor={`incident-action-comment-${incident.id}`}>
              Reason for this action (required to assign, reassign, change priority or escalate)
            </label>
            <textarea
              id={`incident-action-comment-${incident.id}`}
              className="gh-action-comment"
              data-testid={`incident-action-comment-${incident.id}`}
              value={comment}
              onChange={(event) => setComment(event.currentTarget.value)}
              placeholder="Say why you are taking this action..."
              rows={3}
              aria-invalid={Boolean(reasonError)}
            />
            {reasonError && (
              <p className="gh-field-error" role="alert">{reasonError}</p>
            )}
          </div>
          <div className="gh-detail-action-buttons">
            {canEscalate &&
              !incident.escalated &&
              (incident.sla === 'At Risk' || incident.sla === 'Breached') && (
                <button
                  type="button"
                  className="gh-btn-outline danger gh-escalate-button"
                  data-testid={`detail-escalate-${incident.id}`}
                  disabled={busy}
                  onClick={() => runServerAction((reason) => onEscalate(incident.id, reason))}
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
            {canTransfer && (
              <button
                type="button"
                className={isAdministrator ? 'gh-btn-primary admin-transfer-button' : 'gh-btn-outline'}
                data-testid={`detail-transfer-${incident.id}`}
                onClick={() => setTransferOpen(true)}
              >
                Transfer
              </button>
            )}
          </div>

          {mayChangeAssignee && (
            <div className="gh-detail-action-group">
              <label htmlFor={`detail-assignee-${incident.id}`}>
                {assignLabel} to
              </label>
              <div className="gh-detail-action-buttons">
                <select
                  id={`detail-assignee-${incident.id}`}
                  className="gh-select"
                  data-testid={`detail-assignee-${incident.id}`}
                  value={selectedTechnician}
                  onChange={(event) => setSelectedTechnician(event.currentTarget.value)}
                >
                  <option value="">Select an officer</option>
                  {choices.map((item) => (
                    <option key={item.technician_id} value={String(item.technician_id)}>
                      {item.name}
                      {showPlace && item.campus && item.department
                        ? ` · ${item.campus} / ${item.department}`
                        : ''}{' '}
                      ({item.active_ticket_count} active)
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="gh-btn-primary"
                  data-testid={`detail-assign-confirm-${incident.id}`}
                  disabled={!selectedTechnician || busy}
                  onClick={() =>
                    runServerAction(async (reason) => {
                      const ok = await onReassign(incident.id, selectedTechnician, reason);
                      if (ok) setSelectedTechnician('');
                      return ok;
                    })
                  }
                >
                  {assignLabel}
                </button>
              </div>
              {technicianError && (
                <p className="gh-field-error" role="alert">{technicianError}</p>
              )}
              {!technicianError && choices.length === 0 && (
                <p className="gh-muted">
                  No other active officers in this campus and department.
                </p>
              )}
            </div>
          )}

          {canChangePriority && (
            <div className="gh-detail-action-group">
              <label htmlFor={`detail-priority-${incident.id}`}>Change priority</label>
              <select
                id={`detail-priority-${incident.id}`}
                className="gh-select"
                data-testid={`detail-priority-${incident.id}`}
                value={incident.priority}
                disabled={busy}
                onChange={(event) => {
                  const priority = event.currentTarget.value as Priority;
                  void runServerAction((reason) =>
                    onChangePriority(incident.id, priority, reason)
                  );
                }}
              >
                {(['Critical', 'High', 'Medium', 'Low'] as Priority[]).map((priority) => (
                  <option key={priority} value={priority}>{priority}</option>
                ))}
              </select>
            </div>
          )}
        </section>
        
         <section className="gh-ticket-description att-scope" aria-label="Attachments">
          <h4>Attachments</h4>
          <AttachmentList
            ticketNumber={incident.id}
            emptyLabel="No files were attached to this ticket."
          />
        </section>
        
        <section className="gh-action-history" aria-label="Work notes">
          <h4>Work notes</h4>
          {notesError && <p className="gh-field-error" role="alert">{notesError}</p>}
          {notes.length === 0 ? (
            <p>No notes yet.</p>
          ) : (
            <ul>
              {notes.map((note) => (
                <li key={note.id}>
                  <strong>{note.author_name}</strong>
                  <p>{note.body}</p>
                  <time dateTime={note.created_at}>
                    {new Date(note.created_at).toLocaleString()}
                  </time>
                </li>
              ))}
            </ul>
          )}
          {canAddNotes && (
            <form onSubmit={saveNote} className="gh-detail-action-group">
              <label htmlFor={`incident-note-${incident.id}`}>Add a note</label>
              <textarea
                id={`incident-note-${incident.id}`}
                className="gh-action-comment"
                data-testid={`incident-note-${incident.id}`}
                rows={3}
                maxLength={5000}
                value={noteDraft}
                onChange={(event) => setNoteDraft(event.currentTarget.value)}
                placeholder="Share an update with the team..."
              />
              <button
                type="submit"
                className="gh-btn-primary"
                data-testid={`incident-note-save-${incident.id}`}
                disabled={noteSaving || !noteDraft.trim()}
              >
                {noteSaving ? 'Saving…' : 'Add note'}
              </button>
            </form>
          )}
        </section>

        {comments.length > 0 && (
          <section className="gh-action-history" aria-label="Ticket comments and feedback">
            <h4>Comments and feedback</h4>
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
          </section>
        )}
        <TicketMovementList movements={movements} />
        </aside>
      </article>
      {transferOpen && (
        <TransferTicketDialog
          ticketId={incident.id}
          currentDepartment={incident.department}
          currentCampus={incident.campus ?? NO_CAMPUS}
          campusId={incident.campusId}
          kind="incident"
          onCancel={() => setTransferOpen(false)}
          onSubmit={async (request) => {
            const ok = await onTransfer(incident.id, request);
            if (ok !== false) setTransferOpen(false);
            return ok;
          }}
        />
      )}
      <ToastStack toasts={toasts} />
    </DashboardLayout>
  );
};
