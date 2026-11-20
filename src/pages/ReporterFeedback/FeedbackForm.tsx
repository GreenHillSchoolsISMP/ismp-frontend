import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { CheckCircle2, MessageSquare, RotateCcw, Send, Star } from 'lucide-react';
import { StaffLogo } from '../../components/StaffLogo';
import type { ResolutionActions } from '../../api/feedback';
import { errorMessage } from '../Requests/apiErrors';
import { ResolutionDialog } from './ResolutionDialog';
import type { Outcome } from './ResolutionDialog';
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
          <p className="reporter-feedback__brand-sub">Service feedback</p>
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

/**
 * What happened to the ticket, or the way to decide. After a rating it opens
 * the "Is the problem fixed?" dialog by itself; a reporter who put it off can
 * open it again from the button.
 */
export function ResolutionControl({
  actions,
  autoOpen = false,
  allowReopen = true,
}: {
  actions: ResolutionActions;
  autoOpen?: boolean;
  /** Hidden when the rating says the reporter is satisfied. */
  allowReopen?: boolean;
}) {
  const [open, setOpen] = useState(autoOpen);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  if (outcome === 'closed') {
    return (
      <p className="reporter-feedback__outcome is-closed" role="status">
        <CheckCircle2 size={18} aria-hidden="true" />
        The ticket is closed. Thank you for confirming.
      </p>
    );
  }
  if (outcome === 'reopened') {
    return (
      <p className="reporter-feedback__outcome is-reopened" role="status">
        <RotateCcw size={18} aria-hidden="true" />
        The ticket is reopened. The team has been told and will look at it again.
      </p>
    );
  }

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
        onDecided={setOutcome}
      />
    </>
  );
}

interface FeedbackFormProps {
  /** Stars already chosen, for example from the star tapped in an email. */
  initialRating?: number;
  onSubmit: (rating: number, comment: string) => Promise<void>;
  /** When set, a saved rating is followed by the close-or-reopen question. */
  resolution?: ResolutionActions;
}

/** Star rating and optional comment, shared by the in-app and email-link pages. */
export function FeedbackForm({
  initialRating = 0,
  onSubmit,
  resolution,
}: FeedbackFormProps) {
  const [rating, setRating] = useState(
    initialRating >= 1 && initialRating <= 5 ? Math.round(initialRating) : 0
  );
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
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
        {submitted ? 'Feedback submitted' : saving ? 'Saving…' : 'Submit Feedback'}
      </button>

      {submitted && resolution && (
        <ResolutionControl
          actions={resolution}
          allowReopen={canReopenAfter(rating)}
          autoOpen
        />
      )}
    </form>
  );
}

/** A rating that was already given, shown read-only. */
export function GivenRating({
  rating,
  comment,
}: {
  rating: number;
  comment?: string;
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
    </div>
  );
}
