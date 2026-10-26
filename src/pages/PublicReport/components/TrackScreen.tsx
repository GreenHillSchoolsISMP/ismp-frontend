import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Search, User } from 'lucide-react';
import { lookupPublicReport, type PublicReportTicket } from '../../../api/publicReport';
import {
  TICKET_FORMAT_MESSAGE,
  TICKET_MISMATCH_MESSAGE,
  TICKET_PATTERN,
  TRACK_FAILED_MESSAGE,
  TRACK_LOCKED_MESSAGE,
  normaliseTicket,
  type TrackIdentity,
} from '../tracking';
import { TrackResultCard } from './TrackResultCard';

interface TrackScreenProps {
  /** Who proved the report is theirs; null until "Confirm it's you" is done. */
  identity: TrackIdentity | null;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** A ticket carried over from a report that was just sent. */
  initialTicket?: string;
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
 * "Track your report": one ticket number, searched together with the details
 * confirmed in the pop-up, so the backend alone decides whether this person may
 * see this report. The result card is the only thing that ever shows a report.
 */
export function TrackScreen({
  identity,
  lockedUntil,
  initialTicket,
  onConfirmIdentity,
  onHome,
  onStartAgain,
  onAttemptFailed,
  onAttemptMatched,
  onUnlock,
}: TrackScreenProps) {
  const [ticket, setTicket] = useState(() => normaliseTicket(initialTicket ?? ''));
  const [result, setResult] = useState<PublicReportTicket | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const locked = lockedUntil > Date.now();

  const lookup = useCallback(
    async (raw: string) => {
      const number = normaliseTicket(raw);
      setTicket(number);

      if (!TICKET_PATTERN.test(number)) {
        setResult(null);
        setMessage(TICKET_FORMAT_MESSAGE);
        return;
      }

      setSearching(true);
      setMessage(null);
      try {
        const outcome = await lookupPublicReport(
          identity?.mode === 'anon'
            ? { ticketNumber: number, trackingCode: identity.code }
            : {
                ticketNumber: number,
                name: identity?.mode === 'named' ? identity.name : undefined,
                phone: identity?.mode === 'named' ? identity.phone : undefined,
              }
        );

        if (outcome.found) {
          onAttemptMatched();
          setResult(outcome.ticket);
          return;
        }

        // Wrong ticket and wrong details are answered the same way on purpose.
        onAttemptFailed();
        setResult(null);
        setMessage(TICKET_MISMATCH_MESSAGE);
      } catch {
        // Never reached the backend, so this is not an attempt at the report.
        setResult(null);
        setMessage(TRACK_FAILED_MESSAGE);
      } finally {
        setSearching(false);
      }
    },
    [identity, onAttemptFailed, onAttemptMatched]
  );

  // A report that was just sent comes with its own ticket number, so the
  // search runs by itself once the panel opens.
  const autoSearched = useRef(false);
  useEffect(() => {
    if (autoSearched.current || !identity || !initialTicket) return;
    autoSearched.current = true;
    void lookup(initialTicket);
  }, [identity, initialTicket, lookup]);

  // The pause ends by itself, without the person having to reload the page.
  useEffect(() => {
    if (!lockedUntil) return;
    const remaining = Math.max(0, lockedUntil - Date.now());
    const timer = window.setTimeout(onUnlock, remaining);
    return () => window.clearTimeout(timer);
  }, [lockedUntil, onUnlock]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (locked || searching) return;
    void lookup(ticket);
  };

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
          {!identity ? (
            <>
              <p className="pr-panel-status">
                Confirm it’s you first, then search for your ticket.
              </p>
              <div className="pr-acts">
                <button
                  type="button"
                  className="pr-btn pr-btn-navy"
                  onClick={onConfirmIdentity}
                >
                  Confirm it’s you
                  <span className="pr-arrow">
                    <ArrowRight className="pr-ico" aria-hidden="true" />
                  </span>
                </button>
              </div>
            </>
          ) : (
            <>
              <form className="pr-searchrow" noValidate onSubmit={handleSubmit}>
                <div className="pr-field pr-grow">
                  <label htmlFor="pr-t-no" className="sr-only">
                    Ticket number
                  </label>
                  <div className="pr-inp">
                    <Search className="pr-ico" aria-hidden="true" />
                    <input
                      className="pr-input"
                      id="pr-t-no"
                      name="ticket"
                      autoComplete="off"
                      placeholder="Ticket number, e.g. INC-2026-0317"
                      value={ticket}
                      disabled={locked}
                      onChange={(event) => setTicket(event.target.value)}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="pr-btn pr-btn-navy"
                  disabled={locked || searching}
                >
                  {searching ? 'Searching…' : 'Track'}
                  <span className="pr-arrow">
                    <ArrowRight className="pr-ico" aria-hidden="true" />
                  </span>
                </button>
              </form>

              <div className="pr-who">
                <User className="pr-ico" aria-hidden="true" />
                <span>
                  {identity.mode === 'anon'
                    ? `Anonymous report, tracking code ${identity.code}`
                    : `Searching as ${identity.name}`}
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  className="pr-linkbtn"
                  onClick={onStartAgain}
                >
                  Not you? Start again
                </button>
              </div>

              {locked ? (
                <p className="pr-notice pr-notice-bad" role="alert">
                  <AlertCircle className="pr-ico" aria-hidden="true" />
                  <span>{TRACK_LOCKED_MESSAGE}</span>
                </p>
              ) : message ? (
                <p className="pr-notice pr-notice-bad" role="alert">
                  <AlertCircle className="pr-ico" aria-hidden="true" />
                  <span>{message}</span>
                </p>
              ) : null}

              {result ? <TrackResultCard ticket={result} /> : null}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
