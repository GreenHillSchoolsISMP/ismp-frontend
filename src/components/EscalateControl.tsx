import { useRef, useState, type FormEvent } from 'react';
import { AlertCircle, CircleArrowUp, Info, X } from 'lucide-react';
import { toApiError } from '../api/client';
import { escalateTicket, type EscalationTier } from '../api/officer';
import { useUser } from '../context/UserContext';

import './EscalateControl.css';

const OFFICER = 'Campus Action Officer';
const SUPERVISOR = 'Department Supervisor';
const ADMINISTRATOR = 'Administrator';

const WHO_IS_TOLD: Record<EscalationTier, string> = {
  2: 'Your department supervisors have been told.',
  3: 'The department head and administrators have been told.',
};

interface EscalateControlProps {
  /** The incident's ticket number, e.g. `INC-20261104-0014`. */
  ticketNumber: string;
  buttonClassName?: string;
}

/**
 * Lets staff escalate an incident by hand. An officer escalates to Tier 2, a
 * supervisor to Tier 3 and an administrator chooses. A reason is required.
 * The backend decides what is allowed, so its message is shown as it is
 * when it refuses (already escalated, ticket closed).
 */
export const EscalateControl = ({
  ticketNumber,
  buttonClassName = 'gh-btn-outline',
}: EscalateControlProps) => {
  const { profile } = useUser();
  const role = profile.role;

  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [adminTier, setAdminTier] = useState<EscalationTier>(2);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneTier, setDoneTier] = useState<EscalationTier | null>(null);
  const [reasonInvalid, setReasonInvalid] = useState(false);
  const [showTierInfo, setShowTierInfo] = useState(false);
  const reasonRef = useRef<HTMLTextAreaElement>(null);
  

  if (role !== OFFICER && role !== SUPERVISOR && role !== ADMINISTRATOR) {
    return null;
  }

  const fixedTier: EscalationTier | null =
    role === OFFICER ? 2 : role === SUPERVISOR ? 3 : null;
  const tier: EscalationTier = fixedTier ?? adminTier;

  if (doneTier !== null) {
    return (
      <p className="co-hint" data-testid={`escalate-done-${ticketNumber}`}>
        Escalated to Tier {doneTier}. {WHO_IS_TOLD[doneTier]}
      </p>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting) return;
    const text = reason.trim();
    if (!text) {
      setError('Add a reason before escalating.');
      setReasonInvalid(true);
      reasonRef.current?.focus();
      return;
    }
    setSubmitting(true);
    setError('');
    setReasonInvalid(false);
    try {
      await escalateTicket(ticketNumber, text, fixedTier === null ? tier : undefined);
      setDoneTier(tier);
    } catch (failure) {
      setError(toApiError(failure).message || 'Could not escalate this ticket.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        className={`${buttonClassName} gh-escalate-button`}
        data-testid={`escalate-open-${ticketNumber}`}
        onClick={() => setOpen(true)}
      >
        <CircleArrowUp size={14} aria-hidden="true" /> Escalate
      </button>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      {fixedTier === null && (
        <div className="co-field">
          <label htmlFor={`escalate-tier-${ticketNumber}`}>Escalate to</label>
          <select
            id={`escalate-tier-${ticketNumber}`}
            data-testid={`escalate-tier-${ticketNumber}`}
            value={adminTier}
            onChange={(event) =>
              setAdminTier(Number(event.target.value) === 3 ? 3 : 2)
            }
          >
            <option value={2}>Tier 2: department supervisors</option>
            <option value={3}>Tier 3: department head and administrators</option>
          </select>
        </div>
      )}

      <div className="co-field">
        <label htmlFor={`escalate-reason-${ticketNumber}`}>
          Why are you escalating this ticket? (required)
        </label>
        <textarea
          ref={reasonRef}
          id={`escalate-reason-${ticketNumber}`}
          className="gh-action-comment"
          data-testid={`escalate-reason-${ticketNumber}`}
          rows={3}
          maxLength={500}
          value={reason}
          aria-invalid={reasonInvalid}
          aria-describedby={error ? `escalate-error-${ticketNumber}` : undefined}
          onChange={(event) => {
            setReason(event.target.value);
            setError('');
            setReasonInvalid(false);
          }}
        />
      </div>

      {error && (
        <p
          id={`escalate-error-${ticketNumber}`}
          className="escalate-error"
          role="alert"
          data-testid={`escalate-error-${ticketNumber}`}
        >
          <AlertCircle size={14} aria-hidden="true" />
          <span>{error}</span>
        </p>
      )}

      <div className="gh-detail-action-buttons co-escalate-actions">
        <div className={`co-tier-info${showTierInfo ? ' is-open' : ''}`}>
          <button
            type="button"
            className="co-tier-info-trigger"
            aria-label={`Who receives a Tier ${tier} escalation?`}
            aria-expanded={showTierInfo}
            aria-controls={`escalate-tier-info-${ticketNumber}`}
            onClick={() => setShowTierInfo((visible) => !visible)}
          >
            <Info size={16} aria-hidden="true" />
          </button>
          <div
            id={`escalate-tier-info-${ticketNumber}`}
            className="co-tier-info-card"
            role="dialog"
            aria-label={`Tier ${tier} recipients`}
          >
            <div className="co-tier-info-card-heading">
              <strong>Tier {tier} recipients</strong>
              <button
                type="button"
                className="co-tier-info-close"
                aria-label="Close tier recipients"
                onClick={() => setShowTierInfo(false)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <span>
              {tier === 2 ? 'Department supervisors' : 'Department head and administrators'}
            </span>
          </div>
        </div>
        <button
          type="submit"
          className="gh-btn-primary gh-escalate-button"
          data-testid={`escalate-submit-${ticketNumber}`}
          disabled={submitting}
        >
          {submitting ? 'Escalating...' : `Escalate to Tier ${tier}`}
        </button>
        <button
          type="button"
          className="gh-btn-outline"
          onClick={() => {
            setOpen(false);
            setReason('');
            setError('');
            setReasonInvalid(false);
          }}
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
