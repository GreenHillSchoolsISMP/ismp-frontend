import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import {
  fetchTicketFeedback,
  submitTicketFeedback,
  ticketResolution,
  type TicketFeedbackDto,
} from '../../api/feedback';
import { errorMessage, isApiError } from '../Requests/apiErrors';
import {
  canReopenAfter,
  FeedbackCard,
  FeedbackDone,
  FeedbackForm,
  GivenRating,
  ResolutionControl,
  TicketChip,
} from './FeedbackForm';
import type { Outcome } from './ResolutionDialog';
import './ReporterFeedback.css';

export default function ReporterFeedback() {
  const navigate = useNavigate();
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<TicketFeedbackDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setTicket(null);
    setLoadError(null);
    fetchTicketFeedback(ticketId, controller.signal)
      .then(setTicket)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiError(cause) && cause.code === 'aborted') return;
        setLoadError(errorMessage(cause));
      });
    return () => controller.abort();
  }, [ticketId]);

  const resolution = useMemo(() => ticketResolution(ticketId), [ticketId]);
  // Only a resolved ticket can still be closed or reopened.
  const canDecide = ticket?.status === 'RESOLVED';

  const save = async (rating: number, comment: string) => {
    await submitTicketFeedback(ticketId, { rating, comment });
  };

  return (
    <div className="page-shell reporter-feedback-page">
      <AppHeader
        showBack
        onBack={() => navigate(`/requests/${encodeURIComponent(ticketId)}`)}
      />

      <main className="reporter-feedback">
        <FeedbackCard labelledBy="feedback-title">
          {outcome && ticket ? (
            <FeedbackDone
              outcome={outcome}
              number={ticket.ticket_number}
              title={ticket.title}
            />
          ) : (
            <>
              <h1 id="feedback-title" className="reporter-feedback__title">
                How did we do?
              </h1>

              {ticket && (
                <TicketChip number={ticket.ticket_number} title={ticket.title} />
              )}

              {loadError ? (
                <p className="reporter-feedback__message is-error" role="alert">
                  {loadError}
                </p>
              ) : !ticket ? (
                <p className="reporter-feedback__message is-neutral" role="status">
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
                  {canDecide && (
                    <ResolutionControl
                      actions={resolution}
                      allowReopen={canReopenAfter(ticket.feedback.rating)}
                      onDecided={setOutcome}
                    />
                  )}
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
                  <FeedbackForm
                    onSubmit={save}
                    resolution={canDecide ? resolution : undefined}
                    onOutcome={setOutcome}
                  />
                </>
              )}
            </>
          )}
        </FeedbackCard>
      </main>

      <BottomNav />
    </div>
  );
}
