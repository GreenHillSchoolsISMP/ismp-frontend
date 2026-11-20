import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  fetchFeedbackByLink,
  linkResolution,
  submitFeedbackByLink,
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
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchFeedbackByLink(token, controller.signal)
      .then(setTicket)
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        if (isApiError(cause) && cause.code === 'aborted') return;
        setLoadError(errorMessage(cause));
      });
    return () => controller.abort();
  }, [token]);

  const save = async (rating: number, comment: string) => {
    await submitFeedbackByLink(token, { rating, comment });
  };

  const resolution = useMemo(() => linkResolution(token), [token]);
  // Only a resolved ticket can still be closed or reopened.
  const canDecide = ticket?.status === 'RESOLVED';

  return (
    <div className="page-shell reporter-feedback-page reporter-feedback-page--public">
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
                    This ticket has already been rated. Thank you.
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
                    resolution={canDecide ? resolution : undefined}
                    onOutcome={setOutcome}
                  />
                </>
              )}
            </>
          )}
        </FeedbackCard>
      </main>
    </div>
  );
}
