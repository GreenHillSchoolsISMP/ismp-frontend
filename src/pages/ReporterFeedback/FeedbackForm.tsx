import { useState } from 'react';
import type { FormEvent } from 'react';
import { MessageSquare, Send, Star } from 'lucide-react';
import { errorMessage } from '../Requests/apiErrors';
import './ReporterFeedback.css';

interface FeedbackFormProps {
  /** Stars already chosen, for example from the star tapped in an email. */
  initialRating?: number;
  onSubmit: (rating: number, comment: string) => Promise<void>;
}

/** Star rating and optional comment, shared by the in-app and email-link pages. */
export function FeedbackForm({ initialRating = 0, onSubmit }: FeedbackFormProps) {
  const [rating, setRating] = useState(
    initialRating >= 1 && initialRating <= 5 ? Math.round(initialRating) : 0
  );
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

  return (
    <form onSubmit={submit}>
      <div
        className="reporter-feedback__rating"
        role="group"
        aria-label="Rate your experience"
      >
        {Array.from({ length: 5 }, (_, index) => {
          const value = index + 1;
          return (
            <button
              key={value}
              type="button"
              className={`reporter-feedback__star${rating >= value ? ' is-selected' : ''}`}
              aria-label={`Rate ${value} ${value === 1 ? 'star' : 'stars'}`}
              aria-pressed={rating === value}
              onClick={() => {
                setRating(value);
                setError(null);
              }}
              disabled={locked}
            >
              <Star size={30} strokeWidth={2.2} aria-hidden="true" />
            </button>
          );
        })}
      </div>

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
        rows={3}
        maxLength={1000}
        disabled={locked}
      />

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
        <Send size={15} aria-hidden="true" />
        {submitted ? 'Feedback submitted' : saving ? 'Saving…' : 'Submit Feedback'}
      </button>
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
            <Star size={26} strokeWidth={2.2} />
          </span>
        ))}
      </div>
      {comment && <p className="reporter-feedback__comment">“{comment}”</p>}
    </div>
  );
}
