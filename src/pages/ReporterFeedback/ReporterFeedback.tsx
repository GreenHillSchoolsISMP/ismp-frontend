import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MessageSquare, RotateCcw, Send, Star } from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useUser } from '../../context/UserContext';
import { addTicketCommunication } from '../../utils/ticketCommunications';
import './ReporterFeedback.css';

export default function ReporterFeedback() {
  const navigate = useNavigate();
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  const { profile } = useUser();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const reporterName =
    profile.fullName.trim() || profile.username.trim() || 'Reporter';
  const initials = reporterName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const submitFeedback = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (rating === 0) {
      setError('Choose a star rating before submitting your feedback.');
      return;
    }

    const message = comment.trim()
      ? `Rating: ${rating}/5 stars\n\nComment: ${comment.trim()}`
      : `Rating: ${rating}/5 stars.`;

    try {
      addTicketCommunication({
        ticketId,
        author: 'Ticket submitter',
        type: 'feedback',
        action: 'Feedback',
        message,
      });
      setError(null);
      setSubmitted(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not save your feedback. Please try again.'
      );
    }
  };

  return (
    <div className="page-shell reporter-feedback-page">
      <main className="reporter-feedback">
        <section className="reporter-feedback__content" aria-labelledby="feedback-title">
          <AppHeader
            showBack
            onBack={() => navigate(`/requests/${encodeURIComponent(ticketId)}`)}
          />

          <h1 id="feedback-title" className="reporter-feedback__title">
            Feedback
          </h1>

          <div className="reporter-feedback__avatar" aria-hidden="true">
            {profile.avatar ? (
              <img src={profile.avatar} alt="" />
            ) : (
              <span>{initials}</span>
            )}
            <span className="reporter-feedback__online" />
          </div>
          <p className="reporter-feedback__name">{reporterName}</p>
          <p className="reporter-feedback__prompt">
            How was your experience with the support provided for this ticket?
          </p>

          <form onSubmit={submitFeedback}>
            <div className="reporter-feedback__rating" role="group" aria-label="Rate your experience">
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
                    disabled={submitted}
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
              disabled={submitted}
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
              disabled={submitted}
            >
              <Send size={15} aria-hidden="true" />
              {submitted ? 'Feedback submitted' : 'Submit Feedback'}
            </button>
          </form>

          <button
            type="button"
            className="reporter-feedback__reopen"
            onClick={() => navigate(`/requests/${encodeURIComponent(ticketId)}`)}
          >
            <RotateCcw size={15} aria-hidden="true" />
            Re-open ticket
          </button>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
