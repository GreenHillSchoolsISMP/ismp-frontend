import { useState, type FormEvent } from 'react';
import { Check, CircleCheck, Hand, Pause, Play, UserRoundPlus } from 'lucide-react';
import type { RecentTicketStatus } from '../../types';
import { MIN_RESOLUTION_SUMMARY, OFFICER_STATUSES, type OfficerStatus } from './officerStatus';
import { ReopenedAssignControls } from './ReopenedAssignControls';

const STATUS_ICON = { 'In Progress': Play, Pending: Pause, Resolved: CircleCheck } as const;

interface StatusControlsProps {
  ticketId: string;
  status: RecentTicketStatus;
  /** Name of whoever holds the ticket, or undefined while it is unassigned. */
  assigneeName?: string;
  heldByMe: boolean;
  /** The ticket is assigned to the officer but has not been accepted yet. */
  awaitingAcceptance: boolean;
  canAccept: boolean;
  canUpdateStatus: boolean;
  hideMessages?: boolean;
  /** A supervisor viewing the ticket: offers the reopened-ticket actions. */
  supervisorView?: boolean;
  onAssignToMe: () => void;
  onAccept: () => void;
  /** Resolves with an error message when the update was refused, else null. */
  onUpdate: (status: OfficerStatus, message: string) => Promise<string | null>;
}

/**
 * Offers the next ownership or status action available to this officer.
 */
export const StatusControls = ({
  ticketId,
  status,
  assigneeName,
  heldByMe,
  awaitingAcceptance,
  canAccept,
  canUpdateStatus,
  hideMessages = false,
  supervisorView = false,
  onAssignToMe,
  onAccept,
  onUpdate,
}: StatusControlsProps) => {
  const [next, setNext] = useState<OfficerStatus | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const resolving = next === 'Resolved';
  const holding = next === 'Pending';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!next || submitting) return;
    const text = message.trim();
    if (resolving && text.length < MIN_RESOLUTION_SUMMARY) {
      setError(`Describe how it was resolved (at least ${MIN_RESOLUTION_SUMMARY} characters).`);
      return;
    }
    if (holding && text.length === 0) {
      setError('Say why the ticket is on hold.');
      return;
    }
    setSubmitting(true);
    setError('');
    const failure = await onUpdate(next, text);
    setSubmitting(false);
    if (failure) {
      setError(failure);
      return;
    }
    setNext(null);
    setMessage('');
  };

  let body;
    if (!assigneeName && status === 'Reopened') {
    body = supervisorView ? (
      <ReopenedAssignControls
        ticketId={ticketId}
        canSelfAssign={canAccept}
        onAssignToMe={onAssignToMe}
      />
    ) : hideMessages ? null : (
      <p className="co-hint">This ticket was reopened. A supervisor will assign it.</p>
    );
  } else if (!assigneeName) {
    body = canAccept ? (
      <>
        {!hideMessages && <p className="co-hint">Nobody is assigned to this ticket yet.</p>}
        <button
          type="button"
          className="gh-btn-primary"
          data-testid={`assign-${ticketId}`}
          onClick={onAssignToMe}
        >
          <UserRoundPlus size={14} aria-hidden="true" /> Self assign
        </button>
      </>
    ) : hideMessages ? null : (
      <p className="co-hint">This ticket is waiting to be assigned.</p>
    );
  } else if (!heldByMe) {
    body = hideMessages ? null : <p className="co-hint">{assigneeName} is working on this ticket.</p>;
  } else if (awaitingAcceptance) {
    body = canAccept ? (
      <>
        {!hideMessages && (
          <p className="co-hint">This ticket is assigned to you and is waiting to be accepted.</p>
        )}
        <button
          type="button"
          className="gh-btn-primary"
          data-testid={`accept-${ticketId}`}
          onClick={onAccept}
        >
          <Hand size={14} aria-hidden="true" /> Accept ticket
        </button>
      </>
    ) : hideMessages ? null : (
      <p className="co-hint">This ticket is waiting to be accepted.</p>
    );
  } else if (!canUpdateStatus) {
    body = hideMessages
      ? null
      : <p className="co-hint">You do not have permission to change the status.</p>;
  } else {
    body = (
      <form onSubmit={submit} noValidate>
        <div className="gh-detail-action-buttons" role="group" aria-label="Set status">
          {OFFICER_STATUSES.filter((option) => option !== status).map((option) => {
            const Icon = STATUS_ICON[option];
            return (
              <button
                type="button"
                key={option}
                className={`gh-btn-outline ${next === option ? 'selected' : ''}`}
                data-testid={`status-${ticketId}-${option.toLowerCase().replace(' ', '-')}`}
                aria-pressed={next === option}
                onClick={() => {
                  setNext(option);
                  setError('');
                }}
              >
                <Icon size={14} aria-hidden="true" /> {option}
              </button>
            );
          })}
        </div>

        {next && (resolving || holding) && (
          <div className="co-field">
            <label htmlFor={`status-message-${ticketId}`}>
              {resolving ? 'How was this resolved? (required)' : 'Why is this ticket on hold? (required)'}
            </label>
            <textarea
              id={`status-message-${ticketId}`}
              className="gh-action-comment"
              data-testid={`status-message-${ticketId}`}
              rows={4}
              value={message}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `status-error-${ticketId}` : undefined}
              placeholder={
                resolving
                  ? 'What was wrong and what did you do to fix it?'
                  : 'Which part is missing, and when do you expect it?'
              }
              onChange={(event) => setMessage(event.currentTarget.value)}
            />
            <p className="co-hint">
              {resolving
                ? 'The requester will see this and be asked to confirm.'
                : 'The requester is told the ticket is waiting on parts.'}
            </p>
          </div>
        )}

        {next && (
          <div className="co-field">
            {error && (
              <p className="co-error" id={`status-error-${ticketId}`} role="alert">
                {error}
              </p>
            )}
            <button
              type="submit"
              className="gh-btn-primary"
              data-testid={`status-submit-${ticketId}`}
              disabled={submitting}
            >
              <Check size={14} aria-hidden="true" /> {submitting ? 'Saving...' : resolving ? 'Submit resolution' : `Mark as ${next}`}
            </button>
          </div>
        )}
      </form>
    );
  }

  return (
    <section className="gh-detail-actions" aria-label="Status controls">
      <h4>Status</h4>
      {body}
    </section>
  );
};
