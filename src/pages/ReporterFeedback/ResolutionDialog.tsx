import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Modal } from '../../components/Modal';
import type { ResolutionActions } from '../../api/feedback';
import { errorMessage, toRequestError } from '../Requests/apiErrors';
import { resolutionWords, type TicketKind } from './resolutionWords';
import './ReporterFeedback.css';

type Choice = 'close' | 'reopen';
export type Outcome = 'closed' | 'reopened';

const MAX_REASON = 1000;

interface ResolutionDialogProps {
  open: boolean;
  onClose: () => void;
  actions: ResolutionActions;
  /** False when the rating says the reporter is satisfied, so reopening is not offered. */
  allowReopen?: boolean;
  /** A service request is asked in its own words. Anything else reads as an incident. */
  kind?: TicketKind;
  /** Told once the ticket has been closed or reopened. */
  onDecided: (outcome: Outcome) => void;
}

/**
 * Asked after the reporter rates a resolved ticket: is the problem really
 * fixed? "Close ticket" ends it. "Reopen ticket" needs a reason, and the team
 * working the ticket is told that reason. A rating of three or more stars means
 * the reporter is satisfied, so only closing is offered then.
 */
export function ResolutionDialog({
  open,
  onClose,
  actions,
  allowReopen = true,
  kind,
  onDecided,
}: ResolutionDialogProps) {
  const words = resolutionWords(kind);
  const [choice, setChoice] = useState<Choice | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Without the reopen choice there is only one thing to decide, so closing
  // is already picked and the button works straight away.
  const decision: Choice | null = allowReopen ? choice : 'close';

  const submit = async () => {
    if (decision === null) {
      setError('Choose whether to close or reopen the ticket.');
      return;
    }
    if (decision === 'reopen' && reason.trim() === '') {
      setError(words.reasonMissing);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (decision === 'close') await actions.confirm();
      else await actions.reopen(reason.trim());
      onDecided(decision === 'close' ? 'closed' : 'reopened');
      onClose();
    } catch (cause) {
      // Show what the API said ("Ticket not found.", "The ticket is not
      // awaiting confirmation.") instead of a bare status code.
      setError(errorMessage(toRequestError(cause)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title={words.title}
      panelClassName="resolution-dialog"
      footer={
        <div className="resolution-dialog__footer">
          <button
            type="button"
            className="resolution-dialog__later"
            onClick={onClose}
            disabled={saving}
          >
            Decide later
          </button>
          <button
            type="button"
            className={`resolution-dialog__go${
              decision === 'reopen' ? ' is-reopen' : ''
            }`}
            onClick={submit}
            disabled={saving || decision === null}
          >
            {saving
              ? 'Saving…'
              : decision === 'reopen'
                ? 'Reopen ticket'
                : decision === 'close'
                  ? 'Close ticket'
                  : 'Choose an option'}
          </button>
        </div>
      }
    >
      <p className="resolution-dialog__lead">{words.lead}</p>

      <div className="resolution-dialog__choices" role="radiogroup" aria-label="What should happen to the ticket">
        <button
          type="button"
          role="radio"
          aria-checked={decision === 'close'}
          className={`resolution-dialog__choice${decision === 'close' ? ' is-picked' : ''}`}
          onClick={() => {
            setChoice('close');
            setError(null);
          }}
          disabled={saving}
        >
          <span className="resolution-dialog__icon is-close" aria-hidden="true">
            <CheckCircle2 size={20} />
          </span>
          <span className="resolution-dialog__choice-text">
            <strong>Close ticket</strong>
            <small>{words.closeHint}</small>
          </span>
        </button>

        {allowReopen && (
          <button
            type="button"
            role="radio"
            aria-checked={decision === 'reopen'}
            className={`resolution-dialog__choice${decision === 'reopen' ? ' is-picked is-reopen' : ''}`}
            onClick={() => {
              setChoice('reopen');
              setError(null);
            }}
            disabled={saving}
          >
            <span className="resolution-dialog__icon is-reopen" aria-hidden="true">
              <RotateCcw size={20} />
            </span>
            <span className="resolution-dialog__choice-text">
              <strong>Reopen ticket</strong>
              <small>{words.reopenHint}</small>
            </span>
          </button>
        )}
      </div>

      {decision === 'reopen' && (
        <div className="resolution-dialog__reason">
          <label htmlFor="reopen-reason">
            {words.reasonLabel}
            <span aria-hidden="true"> *</span>
          </label>
          <textarea
            id="reopen-reason"
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            placeholder={words.reasonPlaceholder}
            rows={4}
            maxLength={MAX_REASON}
            disabled={saving}
            autoFocus
          />
          <span className="resolution-dialog__count">
            {reason.length}/{MAX_REASON}
          </span>
          <p className="resolution-dialog__note">
            The team working on this ticket will be told your reason.
          </p>
        </div>
      )}

      {error && (
        <p className="resolution-dialog__error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
