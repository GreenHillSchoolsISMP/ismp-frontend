import { ArrowLeft } from 'lucide-react';
import type { TrackIdentity } from '../tracking';
import { NotificationSettingsCard } from './NotificationSettingsCard';
import { TicketSearch } from './TicketSearch';

interface NotifyScreenProps {
  /** Who proved the report is theirs; null until "Confirm it's you" is done. */
  identity: TrackIdentity | null;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** Reopens the "Confirm it's you" pop-up. */
  onConfirmIdentity: () => void;
  onHome: () => void;
  /** "Not you? Start again": forgets the confirmed details. */
  onStartAgain: () => void;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
}

/**
 * "Notification settings": the same search as the tracker, so nobody can change
 * how somebody else is told about their report, followed by the switches.
 */
export function NotifyScreen({
  identity,
  lockedUntil,
  onConfirmIdentity,
  onHome,
  onStartAgain,
  onAttemptFailed,
  onAttemptMatched,
  onUnlock,
}: NotifyScreenProps) {
  return (
    <section className="pr-screen on pr-panelwrap" aria-labelledby="pr-notify-heading">
      <div className="pr-panel">
        <div className="pr-panel-head">
          <button type="button" className="pr-back" onClick={onHome}>
            <ArrowLeft className="pr-ico" aria-hidden="true" />
            Home
          </button>
          <div className="pr-grow">
            <h2 id="pr-notify-heading">Notification settings</h2>
            <p>Choose how we keep you updated about your report.</p>
          </div>
        </div>

        <div className="pr-panel-body">
          <TicketSearch
            identity={identity}
            lockedUntil={lockedUntil}
            actionLabel="Open settings"
            onConfirmIdentity={onConfirmIdentity}
            onStartAgain={onStartAgain}
            onAttemptFailed={onAttemptFailed}
            onAttemptMatched={onAttemptMatched}
            onUnlock={onUnlock}
          >
            {(ticket, confirmed) =>
              confirmed ? (
                <NotificationSettingsCard ticket={ticket} identity={confirmed} />
              ) : null
            }
          </TicketSearch>
        </div>
      </div>
    </section>
  );
}
