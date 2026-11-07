import { ArrowLeft } from 'lucide-react';
import { TicketTracker } from '../../../components/TicketTracker/TicketTracker';
import { fromPublicTrack } from '../../../components/TicketTracker/adapters';
import type { TrackIdentity } from '../tracking';
import { TicketSearch } from './TicketSearch';

interface TrackScreenProps {
  /** Who proved the report is theirs earlier in this visit; null until then. */
  identity: TrackIdentity | null;
  /** Whether the backend can check the details asked for next to the ticket. */
  connected: boolean;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** A ticket carried over from a report that was just sent. */
  initialTicket?: string;
  /** Unsuccessful searches left before searching pauses. */
  attemptsLeft?: number;
  /** A search matched: remember who proved it for the rest of the visit. */
  onVerified?: (identity: TrackIdentity) => void;
  onHome: () => void;
  /** "Not you? Start again": forgets the confirmed details. */
  onStartAgain: () => void;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  /** The backend's attempt limit has been reached. */
  onAttemptLocked: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
}

/**
 * "Track your report": the shared ticket search, followed by the result card,
 * which is the only thing that ever shows a report.
 */
export function TrackScreen({
  identity,
  connected,
  lockedUntil,
  initialTicket,
  attemptsLeft,
  onVerified,
  onHome,
  onStartAgain,
  onAttemptFailed,
  onAttemptLocked,
  onAttemptMatched,
  onUnlock,
}: TrackScreenProps) {
  return (
    <section className="pr-screen on pr-panelwrap" aria-labelledby="pr-track-heading">
      <div className="pr-panel">
        <div className="pr-panel-head">
          <button type="button" className="pr-back" onClick={onHome}>
            <ArrowLeft className="pr-ico" aria-hidden="true" />
            Home
          </button>
          <div className="pr-grow">
            <h2 id="pr-track-heading">Track your report</h2>
            <p>See exactly where your report is, step by step.</p>
          </div>
        </div>

        <div className="pr-panel-body">
          <TicketSearch
            identity={identity}
            connected={connected}
            lockedUntil={lockedUntil}
            initialTicket={initialTicket}
            attemptsLeft={attemptsLeft}
            actionLabel="Track"
            onVerified={onVerified}
            onStartAgain={onStartAgain}
            onAttemptFailed={onAttemptFailed}
            onAttemptLocked={onAttemptLocked}
            onAttemptMatched={onAttemptMatched}
            onUnlock={onUnlock}
          >
            {(ticket) => (
              <div className="pr-result-slot">
                <TicketTracker variant="public" ticket={fromPublicTrack(ticket)} />
              </div>
            )}
          </TicketSearch>
        </div>
      </div>
    </section>
  );
}
