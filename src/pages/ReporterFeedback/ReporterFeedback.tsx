import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useUser } from '../../context/UserContext';
import {
  fetchTicketFeedback,
  submitTicketFeedback,
  type TicketFeedbackDto,
} from '../../api/feedback';
import { errorMessage, isApiError } from '../Requests/apiErrors';
import { FeedbackForm, GivenRating } from './FeedbackForm';
import './ReporterFeedback.css';

export default function ReporterFeedback() {
  const navigate = useNavigate();
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  const { profile } = useUser();
  const [ticket, setTicket] = useState<TicketFeedbackDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setTicket(null);
    setLoadError(null);
    fetchTicketFeedback(ticketId, controller.signal)
      .then(setTicket)
      .catch((cause: unknown) => {
        if (isApiError(cause) && cause.code === 'aborted') return;
        setLoadError(errorMessage(cause));
      });
    return () => controller.abort();
  }, [ticketId]);

  const reporterName =
    profile.fullName.trim() || profile.username.trim() || 'Reporter';
  const initials = reporterName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();

  const save = async (rating: number, comment: string) => {
    await submitTicketFeedback(ticketId, { rating, comment });
  };

  return (
    <div className="page-shell reporter-feedback-page">
      <main className="reporter-feedback">
        <section className="reporter-feedback__content" aria-labelledby="feedback-title">
          <AppHeader
            plain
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
                You have already rated this ticket. Thank you.
              </p>
              <GivenRating
                rating={ticket.feedback.rating}
                comment={ticket.feedback.comment}
              />
            </>
          ) : !ticket.can_rate ? (
            <p className="reporter-feedback__prompt">
              You can rate this ticket once it has been resolved.
            </p>
          ) : (
            <>
              <p className="reporter-feedback__prompt">
                How was your experience with the support provided for this
                ticket?
              </p>
              <FeedbackForm onSubmit={save} />
            </>
          )}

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
