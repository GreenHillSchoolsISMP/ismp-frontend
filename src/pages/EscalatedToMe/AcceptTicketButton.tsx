import { Check, CheckCircle2, Loader2 } from 'lucide-react';

/** Where the accept action stands for one escalation. */
export type AcceptState =
  | 'idle'
  | 'saving'
  | 'accepted'
  | 'accepted-elsewhere'
  | 'unavailable';

interface AcceptTicketButtonProps {
  state: AcceptState;
  /** Button test id; the settled chips use `<testId>-state`. */
  testId: string;
  /** Why the action cannot run, shown as the tooltip and as a short note. */
  unavailableReason?: string;
  onAccept: () => void;
}

/**
 * "Accept this ticket": the real button, its busy spinner and the green
 * "Accepted" state it settles into. The state is owned by the page so a second
 * copy of the row (the phone card) always agrees with the table.
 */
export const AcceptTicketButton = ({
  state,
  testId,
  unavailableReason,
  onAccept,
}: AcceptTicketButtonProps) => {
  if (state === 'accepted') {
    return (
      <span
        className="etm-btn etm-btn--accepted"
        data-testid={`${testId}-state`}
      >
        <Check size={16} aria-hidden="true" />
        Accepted
      </span>
    );
  }

  if (state === 'accepted-elsewhere') {
    return (
      <span
        className="etm-btn etm-btn--muted"
        data-testid={`${testId}-state`}
        title="Someone else in your department already accepted this escalation."
      >
        Accepted by another
      </span>
    );
  }

  if (state === 'unavailable') {
    return (
      <span className="etm-action-stack">
        <button
          type="button"
          className="etm-btn etm-btn--navy"
          data-testid={testId}
          disabled
          title={unavailableReason}
        >
          <CheckCircle2 size={16} aria-hidden="true" />
          Accept this ticket
        </button>
        {unavailableReason ? (
          <span className="etm-action-note">{unavailableReason}</span>
        ) : null}
      </span>
    );
  }

  return (
    <button
      type="button"
      className="etm-btn etm-btn--navy"
      data-testid={testId}
      disabled={state === 'saving'}
      aria-busy={state === 'saving'}
      onClick={onAccept}
    >
      {state === 'saving' ? (
        <Loader2 className="etm-spin" size={16} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={16} aria-hidden="true" />
      )}
      {state === 'saving' ? 'Accepting…' : 'Accept this ticket'}
    </button>
  );
};
