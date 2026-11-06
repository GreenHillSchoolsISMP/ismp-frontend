import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { AlertCircle, ArrowRight, Search, User } from 'lucide-react';
import {
  trackPublicReport,
  type PublicTrackQuery,
} from '../../../api/publicReport';
import {
  verifyPublicReport,
  type VerifiedPublicReportTicket,
} from '../../../api/publicTracking';
import { toApiError } from '../../../api/client';
import {
  TICKET_FORMAT_MESSAGE,
  TICKET_MISMATCH_MESSAGE,
  TICKET_PLACEHOLDER,
  TRACK_FAILED_MESSAGE,
  TRACK_LOCKED_MESSAGE,
  looksLikeTicket,
  normaliseTicket,
  trackQuery,
  type TrackIdentity,
} from '../tracking';

interface TicketSearchProps {
  /** Who proved the report is theirs; null until "Confirm it's you" is done. */
  identity: TrackIdentity | null;
  /** Whether the backend can check the details from "Confirm it's you". */
  connected: boolean;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** A ticket carried over from a report that was just sent. */
  initialTicket?: string;
  /** The words on the submit button: "Track" or "Open settings". */
  actionLabel: string;
  /** Reopens the "Confirm it's you" pop-up. */
  onConfirmIdentity: () => void;
  /** "Not you? Start again": forgets the confirmed details. */
  onStartAgain: () => void;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  /** The backend's attempt limit has been reached. */
  onAttemptLocked: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
  /** What to show once a ticket has been matched, handed the ticket and the identity. */
  children: (
    ticket: VerifiedPublicReportTicket,
    identity: TrackIdentity | null
  ) => ReactNode;
}

/**
 * The one ticket search behind "Track your report": a ticket number, and, once
 * the backend can check them, the details confirmed in the pop-up, so the
 * backend alone decides whether this person may see this report.
 */
export function TicketSearch({
  identity,
  connected,
  lockedUntil,
  initialTicket,
  actionLabel,
  onConfirmIdentity,
  onStartAgain,
  onAttemptFailed,
  onAttemptLocked,
  onAttemptMatched,
  onUnlock,
  children,
}: TicketSearchProps) {
  const inputId = useId();
  const [ticket, setTicket] = useState(() => normaliseTicket(initialTicket ?? ''));
  const [result, setResult] = useState<VerifiedPublicReportTicket | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const locked = lockedUntil > Date.now();
  // Without a working check, the ticket number alone opens the search.
  const needsIdentity = connected && !identity;

  const lookup = useCallback(
    async (raw: string) => {
      const number = normaliseTicket(raw);
      setTicket(number);

      if (!looksLikeTicket(number)) {
        setResult(null);
        setMessage(TICKET_FORMAT_MESSAGE);
        return;
      }

      // The details go with the ticket number only when the backend can check
      // them; otherwise the ticket number is all that is sent.
      const query: PublicTrackQuery =
        connected && identity ? trackQuery(identity, number) : { ticketNumber: number };

      setSearching(true);
      setMessage(null);
      try {
        const ticket: VerifiedPublicReportTicket | null =
          connected && identity && /^INC-/i.test(number)
            ? await verifyPublicReport({
                ticketNumber: number,
                proof:
                  identity.mode === 'anon'
                    ? identity.code
                    : identity.proof,
              })
            : await trackPublicReport(query);

        if (ticket) {
          onAttemptMatched();
          setResult(ticket);
          return;
        }

        // Wrong ticket and wrong details are answered the same way on purpose.
        onAttemptFailed();
        setResult(null);
        setMessage(TICKET_MISMATCH_MESSAGE);
      } catch (error) {
        // A rate limit is a backend lockout, not another failed lookup.
        setResult(null);
        const status =
          error &&
          typeof error === 'object' &&
          'status' in error &&
          typeof error.status === 'number'
            ? error.status
            : toApiError(error).status;
        if (status === 429) {
          onAttemptLocked();
          setMessage(null);
        } else {
          setMessage(TRACK_FAILED_MESSAGE);
        }
      } finally {
        setSearching(false);
      }
    },
    [connected, identity, onAttemptFailed, onAttemptLocked, onAttemptMatched]
  );

  // A report that was just sent comes with its own ticket number, so the
  // search runs by itself once the panel opens.
  const autoSearched = useRef(false);
  useEffect(() => {
    if (autoSearched.current || needsIdentity || !initialTicket) return;
    autoSearched.current = true;
    void lookup(initialTicket);
  }, [needsIdentity, initialTicket, lookup]);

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

  if (needsIdentity) {
    return (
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
    );
  }

  return (
    <>
      <form className="pr-searchrow" noValidate onSubmit={handleSubmit}>
        <div className="pr-field pr-grow">
          <label htmlFor={inputId} className="sr-only">
            Ticket number
          </label>
          <div className="pr-inp">
            <Search className="pr-ico" aria-hidden="true" />
            <input
              className="pr-input"
              id={inputId}
              name="ticket"
              autoComplete="off"
              placeholder={TICKET_PLACEHOLDER}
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
          {searching ? 'Searching…' : actionLabel}
          <span className="pr-arrow">
            <ArrowRight className="pr-ico" aria-hidden="true" />
          </span>
        </button>
      </form>

      {connected && identity ? (
        <div className="pr-who">
          <User className="pr-ico" aria-hidden="true" />
          <span>
            {identity.mode === 'anon'
              ? `Anonymous report, tracking code ${identity.code}`
              : `Searching as ${identity.name}`}
          </span>
          <span aria-hidden="true">·</span>
          <button type="button" className="pr-linkbtn" onClick={onStartAgain}>
            Not you? Start again
          </button>
        </div>
      ) : null}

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

      {result ? children(result, identity) : null}
    </>
  );
}
