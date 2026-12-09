import React, { useState } from 'react';
import { useOptionalSettings } from '../context/SettingsContext';
import { AWAY_ROLES } from '../utils/roleAccess';
import './AwayControl.css';

/** "2026-03-12" read as that plain day, not as UTC midnight. */
function dayWords(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

interface AwayControlProps {
  /** The signed-in role: only a signing officer is offered the switch. */
  role: string;
  /** Wording without the explanation, for the header popup. */
  compact?: boolean;
}

/**
 * The away switch, with the day the person is back. An absent supervisor or
 * head hands the signature to an administrator; an absent administrator to
 * another administrator or a deputy (see `step_recipients` in
 * `ismp/certificates.py`). Nothing is drawn for anyone who does not sign, or
 * outside the settings provider, so a bare render of the header stays quiet.
 */
export const AwayControl: React.FC<AwayControlProps> = ({ role, compact = false }) => {
  const prefs = useOptionalSettings();
  const [error, setError] = useState('');
  if (!prefs || !AWAY_ROLES.includes(role)) return null;

  const { isAway, awayUntil, saveAway, isSaving } = prefs;

  const change = async (away: boolean, until: string | null) => {
    setError('');
    if (!(await saveAway(away, until))) {
      setError('Could not save your availability. Please try again.');
    }
  };

  return (
    <div className={`away${compact ? ' away--compact' : ''}`}>
      <div className="away__row">
        <span className="away__text">
          <span className="away__label">Away</span>
          <span className="away__desc">
            {isAway
              ? awayUntil
                ? `A backup signs for you until ${dayWords(awayUntil)}.`
                : 'A backup signs for you while you are away.'
              : 'A backup signs in your place while you are away.'}
          </span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={isAway}
          aria-label="Away"
          className={`away__switch${isAway ? ' is-on' : ''}`}
          disabled={isSaving}
          onClick={() => void change(!isAway, awayUntil)}
        >
          <span className="away__knob" aria-hidden="true" />
        </button>
      </div>

      {isAway && (
        <label className="away__date">
          Back on
          <input
            type="date"
            aria-label="Back on"
            value={awayUntil ?? ''}
            disabled={isSaving}
            onChange={(event) => void change(true, event.currentTarget.value || null)}
          />
          <span className="away__optional">Optional</span>
        </label>
      )}

      {error && (
        <p className="away__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};
