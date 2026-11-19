import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  fetchFeedbackByLink,
  submitFeedbackByLink,
  type TicketFeedbackDto,
} from '../../api/feedback';
import { errorMessage, isApiError } from '../Requests/apiErrors';
import { FeedbackForm, GivenRating } from './FeedbackForm';
import './ReporterFeedback.css';

/**
 * The page behind the stars in the "resolved" email. It needs no sign in: the
 * signed link names one ticket. The star that was tapped is already chosen,
 * but nothing is saved until the person presses Submit.
 */
export default function RateByLink() {
  const { token = '' } = useParams<{ token: string }>();
  const [search] = useSearchParams();
  const [ticket, setTicket] = useState<TicketFeedbackDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchFeedbackByLink(token, controller.signal)
      .then(setTicket)
      .catch((cause: unknown) => {
        if (isApiError(cause) && cause.code === 'aborted') return;
        setLoadError(errorMessage(cause));
      });
    return () => controller.abort();
  }, [token]);

  const save = async (rating: number, comment: string) => {
    await submitFeedbackByLink(token, { rating, comment });
  };

  return (
    <div className="page-shell reporter-feedback-page">
      <main className="reporter-feedback">
        <section className="reporter-feedback__content" aria-labelledby="feedback-title">
          <h1 id="feedback-title" className="reporter-feedback__title">
            How did we do?
          </h1>

          {ticket && (
            <p className="reporter-feedback__ticket">
              {ticket.ticket_number} · {ticket.title}
            </p>
          )}

          {loadError ? (
            <p className="reporter-feedback__message is-error" role="alert">
              {loadError}
            </p>
          ) : !ticket ? (
            <p className="reporter-feedback__message" role="status">
              Loading…
            </p>
          ) : ticket.feedback ? (
            <>
              <p className="reporter-feedback__prompt">
                This ticket has already been rated. Thank you.
              </p>
              <GivenRating
                rating={ticket.feedback.rating}
                comment={ticket.feedback.comment}
              />
            </>
          ) : !ticket.can_rate ? (
            <p className="reporter-feedback__prompt">
              This ticket has not been resolved yet, so it cannot be rated.
            </p>
          ) : (
            <>
              <p className="reporter-feedback__prompt">
                How was your experience with the support provided for this
                ticket?
              </p>
              <FeedbackForm
                initialRating={Number(search.get('rating')) || 0}
                onSubmit={save}
              />
            </>
          )}
        </section>
      </main>
    </div>
  );
}
