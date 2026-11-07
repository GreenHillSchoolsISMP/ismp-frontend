import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import { AlertCircle, ArrowRight, Hash, KeyRound, Phone, User } from 'lucide-react';
import {
  trackPublicReport,
  type PublicReportTicket,
  type PublicTrackQuery,
} from '../../../api/publicReport';
import { FieldError, invalidProps } from '../../../components/ReportForm/parts/fieldState';
import {
  TICKET_FORMAT_MESSAGE,
  TICKET_MISMATCH_MESSAGE,
  TICKET_PLACEHOLDER,
  TRACK_FAILED_MESSAGE,
  TRACK_LOCKED_MESSAGE,
  attemptsLeftNote,
  identityFromDraft,
  looksLikeTicket,
  normaliseTicket,
  trackQuery,
  validateIdentity,
  type IdentityDraft,
  type IdentityErrors,
  type IdentityMode,
  type TrackIdentity,
} from '../tracking';
import { ChoiceGroup, type ChoiceOption } from './ChoiceGroup';

const MODE_OPTIONS: readonly ChoiceOption<IdentityMode>[] = [
  { value: 'named', label: 'I gave my phone number' },
  { value: 'anon', label: 'I stayed anonymous' },
];

type FormErrors = IdentityErrors & { ticket?: string };

interface TicketSearchProps {
  /** Who proved the report is theirs earlier in this visit, if anyone. */
  identity: TrackIdentity | null;
  /** Whether the backend can check the details next to the ticket number. */
  connected: boolean;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
  /** Unsuccessful searches left before searching pauses. */
  attemptsLeft?: number;
  /** A ticket carried over from a report that was just sent, or from a link. */
  initialTicket?: string;
  /** The words on the submit button. */
  actionLabel: string;
  /** A search matched: remember who proved it, so the next one is quicker. */
  onVerified?: (identity: TrackIdentity) => void;
  /** "Not you? Start again": forgets the remembered details. */
  onStartAgain: () => void;
  /** The backend answered, but not with a report. */
  onAttemptFailed: () => void;
  onAttemptMatched: () => void;
  /** The pause is over, so searching is allowed again. */
  onUnlock: () => void;
  /** What to show once a ticket has been matched, handed the ticket and the identity. */
  children: (ticket: PublicReportTicket, identity: TrackIdentity | null) => ReactNode;
}

/**
 * The one ticket search behind "Track your report": a single form with the
 * ticket number and, once the backend can check them, the one thing that proves
 * the report is theirs: the phone number they gave, or the tracking code of an
 * anonymous report. There is no step before it; the backend alone decides
 * whether this person may see this report.
 */
export function TicketSearch({
  identity,
  connected,
  lockedUntil,
  attemptsLeft,
  initialTicket,
  actionLabel,
  onVerified,
  onStartAgain,
  onAttemptFailed,
  onAttemptMatched,
  onUnlock,
  children,
}: TicketSearchProps) {
  const ticketId = useId();
  const phoneId = useId();
  const codeId = useId();
  const [ticket, setTicket] = useState(() => normaliseTicket(initialTicket ?? ''));
  const [proof, setProof] = useState<IdentityDraft>(() => ({
    mode: identity?.mode ?? 'named',
    phone: identity?.mode === 'named' ? identity.phone : '',
    code: identity?.mode === 'anon' ? identity.code : '',
  }));
  const [errors, setErrors] = useState<FormErrors>({});
  const [result, setResult] = useState<PublicReportTicket | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const locked = lockedUntil > Date.now();
  const needsProof = connected;

  const lookup = useCallback(
    async (raw: string, who: TrackIdentity | null) => {
      const number = normaliseTicket(raw);
      setTicket(number);

      if (!looksLikeTicket(number)) {
        setResult(null);
        setErrors({ ticket: TICKET_FORMAT_MESSAGE });
        return;
      }

      // The proof goes with the ticket number only when the backend can check
      // it; otherwise the ticket number is all that is sent.
      const query: PublicTrackQuery =
        connected && who ? trackQuery(who, number) : { ticketNumber: number };

      setSearching(true);
      setMessage(null);
      setErrors({});
      try {
        const found = await trackPublicReport(query);

        if (found) {
          onAttemptMatched();
          if (connected && who) onVerified?.(who);
          setResult(found);
          return;
        }

        // Wrong ticket and wrong proof are answered the same way on purpose.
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
    [connected, onAttemptFailed, onAttemptMatched, onVerified]
  );

  // A report that was just sent (or opened from a link) comes with its own
  // ticket number. When nothing more is needed to look it up, the search runs
  // by itself; otherwise the number waits in the form for the phone or code.
  const autoSearched = useRef(false);
  useEffect(() => {
    if (autoSearched.current || !initialTicket) return;
    if (needsProof && !identity) return;
    autoSearched.current = true;
    void lookup(initialTicket, identity);
  }, [needsProof, identity, initialTicket, lookup]);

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

    if (!needsProof) {
      void lookup(ticket, null);
      return;
    }

    const found: FormErrors = validateIdentity(proof);
    if (!looksLikeTicket(ticket)) found.ticket = TICKET_FORMAT_MESSAGE;
    setErrors(found);
    const first = found.ticket
      ? ticketId
      : found.phone
        ? phoneId
        : found.code
          ? codeId
          : null;
    if (first) {
      setResult(null);
      setMessage(null);
      document.getElementById(first)?.focus();
      return;
    }

    void lookup(ticket, identityFromDraft(proof));
  };

  const setMode = (mode: IdentityMode) => {
    setProof((current) => ({ ...current, mode }));
    setErrors({});
    setMessage(null);
  };

  const hint = message ? attemptsLeftNote(attemptsLeft ?? 0) : '';

  return (
    <>
      <form
        className={needsProof ? 'pr-trackform' : 'pr-searchrow'}
        noValidate
        onSubmit={handleSubmit}
      >
        <div className="pr-field pr-grow">
          <label htmlFor={ticketId} className={needsProof ? 'pr-label' : 'sr-only'}>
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

        {needsProof ? (
          <>
            <ChoiceGroup
              legend="How did you report?"
              name="pr-track-mode"
              value={proof.mode}
              options={MODE_OPTIONS}
              onChange={setMode}
            />

            {proof.mode === 'named' ? (
              <div className="pr-field pr-grow">
                <label htmlFor={phoneId} className="pr-label">
                  Phone number
                </label>
                <div className="pr-inp">
                  <Phone className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id={phoneId}
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    placeholder="The number you gave, e.g. 0772 123 456"
                    value={proof.phone}
                    disabled={locked}
                    onChange={(event) => {
                      setProof((current) => ({ ...current, phone: event.target.value }));
                      if (errors.phone) setErrors((current) => ({ ...current, phone: undefined }));
                    }}
                    {...invalidProps({ errors, field: 'phone' })}
                  />
                </div>
                <FieldError errors={errors} field="phone" />
              </div>
            ) : (
              <div className="pr-field pr-grow">
                <label htmlFor={codeId} className="pr-label">
                  Tracking code
                </label>
                <div className="pr-inp">
                  <KeyRound className="pr-ico" aria-hidden="true" />
                  <input
                    className="pr-input"
                    id={codeId}
                    name="code"
                    autoComplete="off"
                    autoCapitalize="characters"
                    maxLength={6}
                    placeholder="6 letters or numbers"
                    value={proof.code}
                    disabled={locked}
                    onChange={(event) => {
                      setProof((current) => ({
                        ...current,
                        code: event.target.value.toUpperCase(),
                      }));
                      if (errors.code) setErrors((current) => ({ ...current, code: undefined }));
                    }}
                    {...invalidProps({ errors, field: 'code' })}
                  />
                </div>
                <FieldError errors={errors} field="code" />
              </div>
            )}
          </>
        ) : null}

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
              : 'Checked with your phone number'}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            className="pr-linkbtn"
            onClick={() => {
              setProof({ mode: 'named', phone: '', code: '' });
              setResult(null);
              onStartAgain();
            }}
          >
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
          <span>
            {message}
            {hint ? ` ${hint}` : ''}
          </span>
        </p>
      ) : null}

      {result ? children(result, identity ?? lastProof(proof)) : null}
    </>
  );
}

/** The proof just used, for the result slot, when none was remembered yet. */
function lastProof(proof: IdentityDraft): TrackIdentity | null {
  if (proof.mode === 'anon') {
    return proof.code ? { mode: 'anon', code: proof.code } : null;
  }
  return proof.phone ? { mode: 'named', phone: proof.phone } : null;
}
