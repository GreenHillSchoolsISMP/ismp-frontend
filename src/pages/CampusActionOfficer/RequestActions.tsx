import { useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ClipboardCheck, PackageCheck, ShoppingCart, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { fetchRequestReview, type RequestLifecycleAction, type RequestReviewDto, type ReturnCondition } from '../../api/officer';
import { toApiError } from '../../api/client';
import { ReviewWizard, type ApprovalOffer } from './ReviewWizard';
import type { OfficerQueueRow } from './officerQueue';
import { MIN_RESOLUTION_SUMMARY } from './officerStatus';

/** A decline reason must say something, not just be a word. */
export const MIN_DECLINE_REASON = 5;
/** A note on forwarding to procurement must say something, not just be a word. */
export const MIN_FORWARD_NOTE = 5;

interface RequestActionsProps {
  ticket: OfficerQueueRow;
  /** True while a step is being sent. */
  busy?: boolean;
  /** False when this person cannot act: not their request, or not accepted. */
  enabled: boolean;
  /** Smaller buttons, for a row in the queue. */
  compact?: boolean;
  /**
   * Sends a step. `text` is the reason for a decline or the summary for a
   * completion. Resolves with a message to show, or null when it worked.
   */
  onAct: (
    action: RequestLifecycleAction,
    text: string,
    extra?: ApprovalOffer & { condition?: ReturnCondition }
  ) => Promise<string | null>;
}

/** A request for something that comes back: it has a "return by" answer. */
export const isBorrowed = (ticket: OfficerQueueRow): boolean =>
  ticket.details.some((detail) => detail.key === 'return_by');

/**
 * A request that might be a booking of a venue: it gave a start and an end.
 * The server decides whether a venue on the register matches it.
 */
export const hasWindow = (ticket: OfficerQueueRow): boolean => {
  const keys = new Set(ticket.details.map((detail) => detail.key));
  return (
    (keys.has('start') && keys.has('end')) ||
    (keys.has('from') && keys.has('until')) ||
    (keys.has('departure') && keys.has('return'))
  );
};

type Asking = 'decline' | 'complete' | 'forward' | null;

const CONDITIONS: { value: ReturnCondition; label: string }[] = [
  { value: 'good', label: 'Good' },
  { value: 'damaged', label: 'Damaged, needs repair' },
  { value: 'lost', label: 'Lost, not returned' },
];

/**
 * The next steps of a service request, as buttons: Approve or Decline, then
 * Mark as provided, then Complete (confirm the return). Decline and Complete
 * ask for a few words first. Nothing shows on an incident.
 */
export function RequestActions({ ticket, busy = false, enabled, compact = false, onAct }: RequestActionsProps) {
  const [asking, setAsking] = useState<Asking>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [condition, setCondition] = useState<ReturnCondition | ''>('');
  const [review, setReview] = useState<RequestReviewDto | null>(null);
  const [checking, setChecking] = useState(false);

  const stage = ticket.lifecycle;
  if (ticket.kind !== 'service' || !stage || stage === 'completed' || stage === 'declined') {
    return null;
  }

  const borrowed = isBorrowed(ticket);
  const size = compact ? 'co-act co-act--compact' : 'co-act';
  const completeLabel = borrowed ? 'Complete / confirm return' : 'Complete';
  const provideLabel = borrowed ? 'Mark as provided / issued' : 'Mark as provided';

  /** Units are out on loan for this request: the return needs a condition. */
  const holdsUnits =
    ticket.allocation?.status === 'RESERVED' || ticket.allocation?.status === 'ISSUED';

      /** A room or vehicle booked by time: nothing comes back, so no condition is asked. */
  const isRoom = Boolean(ticket.allocation?.bookable);

  const close = () => {
    setAsking(null);
    setText('');
    setError('');
    setCondition('');
  };

  const send = async (
    action: RequestLifecycleAction,
    note = '',
    extra?: ApprovalOffer & { condition?: ReturnCondition }
  ) => {
    const message = await onAct(action, note, extra);
    if (message) {
      setError(message);
      return false;
    }
    close();
    return true;
  };

  const confirm = async () => {
    const value = text.trim();
    if (asking === 'decline' && value.length < MIN_DECLINE_REASON) {
      setError(`Say why it is declined (at least ${MIN_DECLINE_REASON} characters).`);
      return;
    }
    if (asking === 'forward') {
      if (value.length < MIN_FORWARD_NOTE) {
        setError(
          `Say why this is being sent to procurement (at least ${MIN_FORWARD_NOTE} characters).`
        );
        return;
      }
      await send('forward_procurement', value);
      return;
    }

    if (asking === 'complete' && holdsUnits && !isRoom && !condition) {
      setError('Say what condition it came back in.');
      return;
    }
    if (asking === 'complete' && value.length < MIN_RESOLUTION_SUMMARY) {
      setError(
        borrowed && !isRoom
          ? `Say what came back and its condition (at least ${MIN_RESOLUTION_SUMMARY} characters).`
          : `Say what was done (at least ${MIN_RESOLUTION_SUMMARY} characters).`
      );
      return;
    }
    await send(
      asking === 'decline' ? 'decline' : 'complete',
      value,
      asking === 'complete' && holdsUnits && !isRoom && condition ? { condition } : undefined
    );
  };

  /**
   * Review opens the three screens (Review, Confirm, Approve). What there is
   * to compare depends on the request: a quantity in stock, the calendar of an
   * item or venue, or the officer's own calendar.
   */
  const startReview = async () => {
    setChecking(true);
    try {
      setReview(await fetchRequestReview(ticket.id));
    } catch (cause) {
      setError(toApiError(cause).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="co-acts" data-testid={`request-actions-${ticket.id}`}>
      {stage === 'pending' && (
        <>
          <button
            type="button"
            className={`${size} co-act--approve`}
            disabled={!enabled || busy || checking}
            data-testid={`act-review-${ticket.id}`}
            aria-label={`Review request ${ticket.id}`}
            onClick={startReview}
          >
            <ClipboardCheck size={14} aria-hidden="true" /> {checking ? 'Opening…' : 'Review'}
          </button>
          <button
            type="button"
            className={`${size} co-act--forward`}
            disabled={!enabled || busy}
            data-testid={`act-forward-${ticket.id}`}
            aria-label={`Forward request ${ticket.id} to procurement`}
            onClick={() => setAsking('forward')}
          >
            <ShoppingCart size={14} aria-hidden="true" /> Forward to Procurement
          </button>
          <button
            type="button"
            className={`${size} co-act--decline`}
            disabled={!enabled || busy}
            data-testid={`act-decline-${ticket.id}`}
            aria-label={`Decline request ${ticket.id}`}
            onClick={() => setAsking('decline')}
          >
            <X size={14} aria-hidden="true" /> Decline
          </button>
        </>
      )}

      {stage === 'approved' && (
        <>
        {(holdsUnits || borrowed) && (
            <button
              type="button"
              className={`${size} co-act--provide`}
              disabled={!enabled || busy}
              data-testid={`act-provide-${ticket.id}`}
              aria-label={`${provideLabel}: ${ticket.id}`}
              onClick={() => send('provide')}
            >
              <PackageCheck size={14} aria-hidden="true" /> {provideLabel}
            </button>
          )}
          <button
            type="button"
            className={`${size} co-act--complete`}
            disabled={!enabled || busy}
            data-testid={`act-complete-${ticket.id}`}
            aria-label={`Complete request ${ticket.id}`}
            onClick={() => setAsking('complete')}
          >
            <CheckCircle2 size={14} aria-hidden="true" /> Complete
          </button>
          <button
            type="button"
            className={`${size} co-act--decline`}
            disabled={!enabled || busy}
            data-testid={`act-decline-${ticket.id}`}
            aria-label={`Decline request ${ticket.id}`}
            onClick={() => setAsking('decline')}
          >
            <X size={14} aria-hidden="true" /> Decline
          </button>
        </>
      )}

      {stage === 'provided' && (
        <button
          type="button"
          className={`${size} co-act--complete co-act--primary`}
          disabled={!enabled || busy}
          data-testid={`act-complete-${ticket.id}`}
          aria-label={`${completeLabel}: ${ticket.id}`}
          onClick={() => setAsking('complete')}
        >
          <CheckCircle2 size={14} aria-hidden="true" /> {completeLabel}
        </button>
      )}

      {createPortal(
      <Modal
        open={asking !== null}
        onClose={close}
        title={asking === 'decline' ? 'Decline this request' : asking === 'forward' ? 'Forward to procurement' : completeLabel}
        panelClassName="co-act-dialog"
        footer={
          <div className="co-act-dialog__footer">
            <button type="button" className="gh-btn-outline" onClick={close} disabled={busy}>
              Cancel
            </button>
            <button
              type="button"
              className={
                asking === 'decline'
                  ? 'co-act co-act--decline'
                  : asking === 'forward'
                    ? 'co-act co-act--complete co-act--primary'
                    : 'co-act co-act--complete co-act--primary'
              }
              onClick={confirm}
              disabled={busy}
              data-testid="act-dialog-confirm"
            >
              {busy
                ? 'Saving…'
                : asking === 'decline'
                  ? 'Decline request'
                  : asking === 'forward'
                    ? 'Forward and close'
                    : borrowed && !isRoom
                      ? 'Confirm return'
                      : 'Complete request'}
            </button>
          </div>
        }
      >
        <p className="co-act-dialog__lead">
          {asking === 'decline'
            ? `${ticket.id} will be closed and the requester will be told why.`
            : asking === 'forward'
              ? `${ticket.id} needs something to be bought. The requester is emailed the link to the procurement system, and this request is resolved and closed.`
              : borrowed && !isRoom
              ? `${ticket.id} is back. Say what came back and its condition. The requester then confirms it.`
              : `${ticket.id} is done. Say what was done.${holdsUnits ? '' : ' The requester then confirms it.'}`}
        </p>
        {(asking === 'decline' || asking === 'forward') && (
          <p className="co-act-dialog__note">
            No completion certificate will be issued.
          </p>
        )}
        {asking === 'complete' && holdsUnits && !isRoom && (
          <label className="co-act-dialog__field" htmlFor={`act-condition-${ticket.id}`}>
            Condition it came back in
            <select
              id={`act-condition-${ticket.id}`}
              value={condition}
              onChange={(event) => {
                setCondition(event.currentTarget.value as ReturnCondition | '');
                setError('');
              }}
            >
              <option value="">Choose…</option>
              {CONDITIONS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="co-act-dialog__field" htmlFor={`act-note-${ticket.id}`}>
          {asking === 'decline'
            ? 'Reason'
            : asking === 'forward'
                ? 'Note for the record'
              : borrowed && !isRoom
                ? 'What came back, and its condition'
                : 'What was done'}
          <textarea
            id={`act-note-${ticket.id}`}
            rows={4}
            value={text}
            maxLength={asking === 'decline' ? 1000 : 2000}
            onChange={(event) => {
              setText(event.currentTarget.value);
              setError('');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `act-error-${ticket.id}` : undefined}
          />
        </label>
        {error && (
          <p className="co-error" role="alert" id={`act-error-${ticket.id}`}>
            {error}
          </p>
        )}
      </Modal>,
      document.body
      )}

      {review && (
        <ReviewWizard
          ticket={ticket}
          review={review}
          busy={busy}
          onClose={() => setReview(null)}
          onApprove={async (offer) => {
            const message = await onAct('approve', '', offer);
            if (!message) setReview(null);
            return message;
          }}
        />
      )}

      {error && asking === null && (
        <p className="co-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
