import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { PublicReportTicket } from '../../../api/publicReport';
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
 * "Track your report": the shared ticket search, and, once a ticket matches,
 * a screen of its own for the report, so the details fill the page instead of
 * opening as a card over the search.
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
  const [ticket, setTicket] = useState<PublicReportTicket | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // The matched report replaces the search, so the caret follows it there.
  useEffect(() => {
    if (ticket) headingRef.current?.focus();
  }, [ticket]);

  return (
    <>
      <section
        className={`pr-screen${ticket ? '' : ' on'} pr-panelwrap`}
        aria-labelledby="pr-track-heading"
        hidden={ticket !== null}
      >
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
              onResult={setTicket}
            />
          </div>
        </div>
      </section>

      {ticket ? (
        <section
          className="pr-screen on pr-panelwrap"
          aria-labelledby="pr-ticket-heading"
        >
          <div className="pr-panel">
            <div className="pr-panel-head">
              <button type="button" className="pr-back" onClick={onHome}>
                <ArrowLeft className="pr-ico" aria-hidden="true" />
                Home
              </button>
              <div className="pr-grow">
                <h2 id="pr-ticket-heading" ref={headingRef} tabIndex={-1}>
                  Your report
                </h2>
                <p>Follow it from the day it was sent to the day it is closed.</p>
              </div>
            </div>

            <div className="pr-panel-body">
              <TicketTracker variant="public" ticket={fromPublicTrack(ticket)} />
            </div>

            <div className="pr-panel-foot">
              <button
                type="button"
                className="pr-btn pr-btn-navy"
                onClick={() => setTicket(null)}
              >
                Track another report
              </button>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
