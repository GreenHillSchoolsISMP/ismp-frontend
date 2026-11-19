import { useEffect, useState } from 'react';
import { Star } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { fetchTicketFeedback, type TicketFeedbackDto } from '../../../api/feedback';

/**
 * The rating on a resolved ticket. The person who raised it is asked how it
 * went; the resolver and admins read the rating they were given. Nothing shows
 * when the ticket cannot be rated and has no rating, or the person may not see it.
 */
export function TicketRating({ ticketId }: { ticketId: string }) {
  const navigate = useNavigate();
  const [feedback, setFeedback] = useState<TicketFeedbackDto | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setFeedback(null);
    fetchTicketFeedback(ticketId, controller.signal)
      .then(setFeedback)
      .catch(() => setFeedback(null));
    return () => controller.abort();
  }, [ticketId]);

  if (!feedback) return null;

  if (feedback.feedback) {
    const { rating, comment } = feedback.feedback;
    return (
      <div className="detail-rating" role="note" aria-label="Rating">
        <span className="detail-rating__stars" role="img" aria-label={`Rated ${rating} out of 5`}>
          {Array.from({ length: 5 }, (_, index) => (
            <Star
              key={index}
              size={18}
              strokeWidth={2}
              className={index < rating ? 'is-on' : undefined}
              aria-hidden="true"
            />
          ))}
        </span>
        <div>
          <strong>Rated {rating} out of 5</strong>
          {comment && <p>“{comment}”</p>}
        </div>
      </div>
    );
  }

  if (!feedback.can_rate) return null;

  return (
    <div className="detail-rating detail-rating--ask" role="note" aria-label="Rate this service">
      <Star size={20} strokeWidth={2} aria-hidden="true" />
      <div>
        <strong>How did we do?</strong>
        <p>Tell us how this was handled. It takes a few seconds.</p>
      </div>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={() => navigate(`/reporterFeedback/${encodeURIComponent(ticketId)}`)}
      >
        Rate this service
      </button>
    </div>
  );
}
