import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Info,
  MessageSquare,
  RotateCcw,
  Send,
  Star,
} from 'lucide-react';
import { StaffLogo } from '../../components/StaffLogo';
import type { ClosedBy, ResolutionActions } from '../../api/feedback';
import { errorMessage } from '../Requests/apiErrors';
import { ResolutionDialog } from './ResolutionDialog';
import type { Outcome } from './ResolutionDialog';
import type { TicketKind } from './resolutionWords';
import './ReporterFeedback.css';

const STAR_WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
const MAX_COMMENT = 1000;

/**
 * Three stars or more means the reporter is satisfied, so the ticket can only
 * be closed; only a one- or two-star rating offers reopening it.
 */
export const canReopenAfter = (rating: number) => rating < 3;

/** The card both feedback pages sit in: a navy band, then the content. */
export function FeedbackCard({
  children,
  labelledBy,
}: {
  children: ReactNode;
  labelledBy: string;
}) {
  return (
    <section className="reporter-feedback__content" aria-labelledby={labelledBy}>
      <div className="reporter-feedback__band">
        <span className="reporter-feedback__orb" aria-hidden="true" />
        <StaffLogo alt="" className="reporter-feedback__logo" />
        <div>
          <p className="reporter-feedback__brand">GreenHill Schools</p>
          <p className="reporter-feedback__brand-sub">Feedback</p>
        </div>
      </div>
      <div className="reporter-feedback__body">{children}</div>
    </section>
  );
}

/** The ticket this feedback is about. */
export function TicketChip({ number, title }: { number: string; title: string }) {
  return (
    <p className="reporter-feedback__ticket">
      <span className="reporter-feedback__ticket-number">{number}</span>
      <span className="reporter-feedback__ticket-title">{title}</span>
    </p>
  );
}

/** The last screen: the reporter has closed or reopened the ticket. */
export function FeedbackDone({
  outcome,
  number,
  title,
  kind,
}: {
  outcome: Outcome;
  number: string;
  title: string;
  kind?: TicketKind;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const closed = outcome === 'closed';

  useEffect(() => {
    heading.current?.focus();
    // The decision dialog closes in the same moment this screen appears, and
    // its cleanup can hand focus back to the page after the line above has run
    // (it does on a slow machine). Focusing once more on the next frame, after
    // the dialog is gone, makes the heading the one thing that keeps focus.
    const frame = window.requestAnimationFrame(() => heading.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="reporter-feedback__done">
      {closed ? (
        <CheckCircle2
          size={56}
          strokeWidth={1.8}
          className="reporter-feedback__done-icon is-closed"
          aria-hidden="true"
        />
      ) : (
        <RotateCcw
          size={56}
          strokeWidth={1.8}
          className="reporter-feedback__done-icon is-reopened"
          aria-hidden="true"
        />
      )}
      <h1
        ref={heading}
        id="feedback-title"
        className="reporter-feedback__done-title"
        tabIndex={-1}
      >
        {closed
          ? 'Thank you, your ticket is closed'
          : "Thank you, we've reopened your ticket"}
      </h1>

      <TicketChip number={number} title={title} />

      <p className="reporter-feedback__prompt">
        {closed
          ? kind === 'service'
            ? "We've recorded your feedback. If you need something else, you can send a new request."
            : "We've recorded your feedback. If the problem comes back, you can report it again."
          : "We've recorded your feedback and the team will follow up. You'll get an email when there is an update."}
      </p>
      <p className="reporter-feedback__hint">You can now close this tab.</p>
    </div>
  );
}

/** The message the API also uses, so both sides say the same thing. */
export const closedMessage = (number: string, closedBy: ClosedBy | null) =>
  closedBy === 'auto' || closedBy === 'return' || closedBy === 'procurement'
    ? `Ticket ${number} has been closed.`
    : `Ticket ${number} has been confirmed and closed.`;

/**
 * A ticket that was already confirmed and closed: the email link was opened
 * twice, the button was pressed twice, or the ticket closed itself after 48
 * hours. There is nothing left to decide, so the page says so calmly.
 */
export function AlreadyClosed({
  number,
  title,
  closedBy,
}: {
  number: string;
  title: string;
  closedBy: ClosedBy | null;
}) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus();
    // The decision dialog closes in the same moment this screen appears, and
    // its cleanup can hand focus back to the page after the line above has run
    // (it does on a slow machine). Focusing once more on the next frame, after
    // the dialog is gone, makes the heading the one thing that keeps focus.
    const frame = window.requestAnimationFrame(() => heading.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="reporter-feedback__done">
      <Info
        size={56}
        strokeWidth={1.8}
        className="reporter-feedback__done-icon is-info"
        aria-hidden="true"
      />
      <h1
        ref={heading}
        id="feedback-title"
        className="reporter-feedback__done-title"
        tabIndex={-1}
      >
        This ticket is already closed
      </h1>

      <TicketChip number={number} title={title} />

      <p className="reporter-feedback__prompt">{closedMessage(number, closedBy)}</p>
      <p className="reporter-feedback__hint">You can now close this tab.</p>
      <Link to="/report" className="reporter-feedback__done-link">
        Report a new issue
      </Link>
    </div>
  );
}

/**
 * The way to decide what happens to the ticket. After a rating it opens the
 * "Is the problem fixed?" dialog by itself; a reporter who put it off can open
 * it again from the button.
 */
export function ResolutionControl({
  actions,
  autoOpen = false,
  allowReopen = true,
  kind,
  onDecided,
}: {
  actions: ResolutionActions;
  autoOpen?: boolean;
  /** Hidden when the rating says the reporter is satisfied. */
  allowReopen?: boolean;
  kind?: TicketKind;
  onDecided: (outcome: Outcome) => void;
}) {
  const [open, setOpen] = useState(autoOpen);

  return (
    <>
      <button
        type="button"
        className="reporter-feedback__decide"
        onClick={() => setOpen(true)}
      >
        {allowReopen ? 'Close or reopen this ticket' : 'Close this ticket'}
      </button>
      <ResolutionDialog
        open={open}
        onClose={() => setOpen(false)}
        actions={actions}
        allowReopen={allowReopen}
        kind={kind}
        onDecided={onDecided}
      />
    </>
  );
}

interface FeedbackFormProps {
  /** Stars already chosen, for example from the star tapped in an email. */
  initialRating?: number;
    /** The comment already saved, when the person is changing their rating. */
  initialComment?: string;
  /** The text of the submit button. */
  submitLabel?: string;
  /** When set, a Cancel button lets the person leave without saving. */
  onCancel?: () => void;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  /** When set, a saved rating is followed by the close-or-reopen question. */
  resolution?: ResolutionActions;
  /** Which words the close-or-reopen question uses. */
  kind?: TicketKind;
  /** Told once the ticket has been closed or reopened. */
  onOutcome?: (outcome: Outcome) => void;
}

/** Star rating and optional comment, shared by the in-app and email-link pages. */
export function FeedbackForm({
  initialRating = 0,
  initialComment = '',
  submitLabel = 'Submit Feedback',
  onCancel,
  onSubmit,
  resolution,
  kind,
  onOutcome,
}: FeedbackFormProps) {
  const [rating, setRating] = useState(
    initialRating >= 1 && initialRating <= 5 ? Math.round(initialRating) : 0
  );
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState(initialComment);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating === 0) {
      setError('Choose a star rating before submitting your feedback.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(rating, comment.trim());
      setSubmitted(true);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setSaving(false);
    }
  };

  const locked = saving || submitted;
  const shown = hover || rating;

  return (
    <form onSubmit={submit} className="reporter-feedback__form">
      <div
        className="reporter-feedback__rating"
        role="group"
        aria-label="Rate your experience"
        onMouseLeave={() => setHover(0)}
      >
        {Array.from({ length: 5 }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className={`reporter-feedback__star${shown >= value ? ' is-selected' : ''}`}
              aria-label={`Rate ${value} ${value === 1 ? 'star' : 'stars'}`}
              aria-pressed={rating === value}
              onClick={() => {
                setRating(value);
                setError(null);
              }}
              onMouseEnter={() => !locked && setHover(value)}
              disabled={locked}
            >
              <Star size={38} strokeWidth={1.8} aria-hidden="true" />
            </button>
          );
        })}
      </div>
      <p className="reporter-feedback__word" aria-live="polite">
        {shown ? STAR_WORDS[shown - 1] : 'Tap a star to rate'}
      </p>

      <label className="reporter-feedback__label" htmlFor="feedback-comment">
        <MessageSquare size={15} aria-hidden="true" />
        Additional Comments (Optional)
      </label>
      <textarea
        id="feedback-comment"
        className="reporter-feedback__textarea"
        value={comment}
        onChange={(event) => setComment(event.currentTarget.value)}
        placeholder="Tell us more about the service provided..."
        rows={4}
        maxLength={MAX_COMMENT}
        disabled={locked}
      />
      <span className="reporter-feedback__count" aria-hidden="true">
        {comment.length}/{MAX_COMMENT}
      </span>

      {error && (
        <p className="reporter-feedback__message is-error" role="alert">
          {error}
        </p>
      )}
      {submitted && (
        <p className="reporter-feedback__message" role="status">
          Thank you. Your feedback has been saved.
        </p>
      )}

      <button
        type="submit"
        className="reporter-feedback__submit"
        disabled={locked}
      >
        <Send size={16} aria-hidden="true" />
        {submitted ? 'Feedback submitted' : saving ? 'Saving…' : submitLabel}
      </button>
      {onCancel && !submitted && (
        <button
          type="button"
          className="reporter-feedback__secondary"
          data-testid="cancel-change-rating"
          disabled={saving}
          onClick={onCancel}
        >
          Cancel
        </button>
      )}

      {submitted && resolution && onOutcome && (
        <ResolutionControl
          actions={resolution}
          allowReopen={canReopenAfter(rating)}
          autoOpen
          kind={kind}
          onDecided={onOutcome}
        />
      )}
    </form>
  );
}

/** A rating that was already given, shown read-only. */
export function GivenRating({
  rating,
  comment,
  onChange,
}: {
  rating: number;
  comment?: string;
  /** Given only when the requester may change the rating. */
  onChange?: () => void;
}) {
  return (
    <div className="reporter-feedback__given">
      <div
        className="reporter-feedback__rating"
        role="img"
        aria-label={`Rated ${rating} out of 5`}
      >
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className={`reporter-feedback__star${rating >= index + 1 ? ' is-selected' : ''}`}
            aria-hidden="true"
          >
            <Star size={32} strokeWidth={1.8} />
          </span>
        ))}
      </div>
      {comment && <p className="reporter-feedback__comment">“{comment}”</p>}
      {onChange && (
        <button
          type="button"
          className="reporter-feedback__link"
          data-testid="change-rating"
          onClick={onChange}
        >
          Change rating
        </button>
      )}
    </div>
  );
}