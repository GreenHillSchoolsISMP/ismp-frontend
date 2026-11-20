import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Modal } from '../../components/Modal';
import type { ResolutionActions } from '../../api/feedback';
import { errorMessage } from '../Requests/apiErrors';
import './ReporterFeedback.css';

type Choice = 'close' | 'reopen';
export type Outcome = 'closed' | 'reopened';

const MAX_REASON = 1000;

interface ResolutionDialogProps {
  open: boolean;
  onClose: () => void;
  actions: ResolutionActions;
  /** Told once the ticket has been closed or reopened. */
  onDecided: (outcome: Outcome) => void;
}

/**
 * Asked after the reporter rates a resolved ticket: is the problem really
 * fixed? "Close ticket" ends it. "Reopen ticket" needs a reason, and the team
 * working the ticket is told that reason.
 */
export function ResolutionDialog({
  open,
  onClose,
  actions,
  onDecided,
}: ResolutionDialogProps) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (choice === null) {
      setError('Choose whether to close or reopen the ticket.');
      return;
    }
    if (choice === 'reopen' && reason.trim() === '') {
      setError('Tell us what is still wrong, so the team can fix it.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (choice === 'close') await actions.confirm();
      else await actions.reopen(reason.trim());
      onDecided(choice === 'close' ? 'closed' : 'reopened');
      onClose();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? () => undefined : onClose}
      title="Is the problem fixed?"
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
              choice === 'reopen' ? ' is-reopen' : ''
            }`}
            onClick={submit}
            disabled={saving || choice === null}
          >
            {saving
              ? 'Saving…'
              : choice === 'reopen'
                ? 'Reopen ticket'
                : choice === 'close'
                  ? 'Close ticket'
                  : 'Choose an option'}
          </button>
        </div>
      }
    >
      <p className="resolution-dialog__lead">
        Thank you for your feedback. Now tell us what should happen to the
        ticket.
      </p>

      <div className="resolution-dialog__choices" role="radiogroup" aria-label="What should happen to the ticket">
        <button
          type="button"
          role="radio"
          aria-checked={choice === 'close'}
          className={`resolution-dialog__choice${choice === 'close' ? ' is-picked' : ''}`}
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
            <small>I am satisfied. The problem is fixed.</small>
          </span>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={choice === 'reopen'}
          className={`resolution-dialog__choice${choice === 'reopen' ? ' is-picked is-reopen' : ''}`}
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
            <small>I am not satisfied. It still needs work.</small>
          </span>
        </button>
      </div>

      {choice === 'reopen' && (
        <div className="resolution-dialog__reason">
          <label htmlFor="reopen-reason">
            Why are you reopening it?
            <span aria-hidden="true"> *</span>
          </label>
          <textarea
            id="reopen-reason"
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            placeholder="Describe what is still not working…"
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
