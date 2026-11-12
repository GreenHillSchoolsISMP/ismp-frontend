import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { AlertCircle, ArrowRight, Hash } from 'lucide-react';
import {
  trackPublicReport,
  type PublicReportTicket,
} from '../../../api/publicReport';
import { FieldError, invalidProps } from '../../../components/ReportForm/parts/fieldState';
import { toApiError } from '../../../api/client';
import {
  TICKET_FORMAT_MESSAGE,
  TICKET_MISMATCH_MESSAGE,
  TICKET_PLACEHOLDER,
  TRACK_FAILED_MESSAGE,
  TRACK_LOCKED_MESSAGE,
  attemptsLeftNote,
  looksLikeTicket,
  normaliseTicket,
} from '../tracking';

type FormErrors = { ticket?: string };

interface TicketSearchProps {
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** Unsuccessful searches left before searching pauses. */
  attemptsLeft?: number;
  /** A ticket carried over from a report that was just sent, or from a link. */
  initialTicket?: string;
  /** The words on the submit button. */
  actionLabel: string;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  /** The backend's attempt limit has been reached. */
  onAttemptLocked: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
  /** A ticket was matched: its own screen takes over from here. */
  onResult?: (ticket: PublicReportTicket) => void;
}

/**
 * The one ticket search behind "Track your report": a single box for the
 * ticket number. The number is all anyone needs to follow a report.
 */
export function TicketSearch({
  lockedUntil,
  attemptsLeft,
  initialTicket,
  actionLabel,
  onAttemptFailed,
  onAttemptLocked,
  onAttemptMatched,
  onUnlock,
  onResult,
}: TicketSearchProps) {
  const ticketId = useId();
  const [ticket, setTicket] = useState(() => normaliseTicket(initialTicket ?? ''));
  const [errors, setErrors] = useState<FormErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const locked = lockedUntil > Date.now();

  const lookup = useCallback(
    async (raw: string) => {
      const number = normaliseTicket(raw);
      setTicket(number);

      if (!looksLikeTicket(number)) {
        setErrors({ ticket: TICKET_FORMAT_MESSAGE });
        return;
      }

      setSearching(true);
      setMessage(null);
      setErrors({});
      try {
        const found = await trackPublicReport({ ticketNumber: number });

        if (found) {
          onAttemptMatched();
          onResult?.(found);
          return;
        }

        onAttemptFailed();
        setMessage(TICKET_MISMATCH_MESSAGE);
      } catch (error) {
        // A rate limit is a backend lockout, not another failed lookup.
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
    [onAttemptFailed, onAttemptLocked, onAttemptMatched, onResult]
  );

  // A report that was just sent (or opened from a link) comes with its own
  // ticket number, so the search runs by itself.
  const autoSearched = useRef(false);
  useEffect(() => {
    if (autoSearched.current || !initialTicket) return;
    autoSearched.current = true;
    void lookup(initialTicket);
  }, [initialTicket, lookup]);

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

    if (!looksLikeTicket(ticket)) {
      setErrors({ ticket: TICKET_FORMAT_MESSAGE });
      setMessage(null);
      document.getElementById(ticketId)?.focus();
      return;
    }

    void lookup(ticket);
  };

  const hint = message ? attemptsLeftNote(attemptsLeft ?? 0) : '';

  return (
    <>
      <form
        className="pr-searchrow"
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="pr-field pr-grow">
          <label htmlFor={ticketId} className="sr-only">
            Ticket number
          </label>
          <div className="pr-inp">
            <Hash className="pr-ico" aria-hidden="true" />
            <input
              className="pr-input"
              id={ticketId}
              name="ticket"
              autoComplete="off"
              autoCapitalize="characters"
              placeholder={TICKET_PLACEHOLDER}
              value={ticket}
              disabled={locked}
              onChange={(event) => {
                setTicket(event.target.value);
                if (errors.ticket) setErrors((current) => ({ ...current, ticket: undefined }));
              }}
              {...invalidProps({ errors, field: 'ticket' })}
            />
          </div>
          <FieldError errors={errors} field="ticket" />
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

      {locked ? (
        <p className="pr-notice pr-notice-bad" role="alert">
          <AlertCircle className="pr-ico" aria-hidden="true" />
          <span>{TRACK_LOCKED_MESSAGE}</span>
        </p>
      ) : message ? (
        <p className="pr-notice pr-notice-bad" role="alert">
          <AlertCircle className="pr-ico" aria-hidden="true" />
          <span>
            {message}
            {hint ? ` ${hint}` : ''}
          </span>
        </p>
      ) : null}
    </>
  );
}
