import { useEffect, useMemo, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  fetchFeedbackByLink,
  linkResolution,
  submitFeedbackByLink,
  type ResolutionActions,
  type TicketFeedbackDto,
} from '../../api/feedback';
import {
  alreadyClosedConflict,
  errorMessage,
  isApiError,
  type AlreadyClosedConflict,
} from '../Requests/apiErrors';
import {
  AlreadyClosed,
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
  const [conflict, setConflict] = useState<AlreadyClosedConflict | null>(null);
  const [changing, setChanging] = useState(false);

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

  /**
   * The link can be opened twice and the button pressed twice. Whichever
   * request loses is told the ticket is closed already, which ends on the
   * same calm screen as loading a closed ticket.
   */
  const resolution = useMemo<ResolutionActions>(() => {
    const actions = linkResolution(token);
    return {
      confirm: async () => {
        try {
          await actions.confirm();
        } catch (cause) {
          const alreadyClosed = alreadyClosedConflict(cause);
          if (alreadyClosed === null) throw cause;
          setConflict(alreadyClosed);
        }
      },
      reopen: actions.reopen,
    };
  }, [token]);

  // Only a resolved ticket can still be closed or reopened.
  const canDecide = ticket?.status === 'RESOLVED';
  const isClosed =
    ticket !== null && (ticket.status === 'CLOSED' || conflict !== null);
  const closedBy =
    ticket?.status === 'CLOSED' ? ticket.closed_by : (conflict?.closedBy ?? null);

  return (
    <div className="page-shell reporter-feedback-page reporter-feedback-page--public">
      <main className="reporter-feedback">
        <FeedbackCard labelledBy="feedback-title">
          {isClosed && ticket ? (
            <AlreadyClosed
              number={ticket.ticket_number}
              title={ticket.title}
              closedBy={closedBy}
            />
          ) : outcome && ticket ? (
            <FeedbackDone
              outcome={outcome}
              kind={ticket.kind}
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
                changing ? (
                  <>
                    <p className="reporter-feedback__prompt">
                      Update your rating for this ticket.
                    </p>
                    <FeedbackForm
                      initialRating={ticket.feedback.rating}
                      initialComment={ticket.feedback.comment}
                      submitLabel="Save rating"
                      onSubmit={save}
                      onCancel={() => setChanging(false)}
                      resolution={canDecide ? resolution : undefined}
                      kind={ticket.kind}
                      onOutcome={setOutcome}
                    />
                  </>
                ) : (
                  <>
                    <p className="reporter-feedback__prompt">
                      This ticket has already been rated. Thank you.
                    </p>
                    <GivenRating
                      rating={ticket.feedback.rating}
                      comment={ticket.feedback.comment}
                      onChange={
                        ticket.can_change_rating
                          ? () => setChanging(true)
                          : undefined
                      }
                    />
                    {canDecide && (
                      <ResolutionControl
                        actions={resolution}
                        kind={ticket.kind}
                        allowReopen={canReopenAfter(ticket.feedback.rating)}
                        onDecided={setOutcome}
                      />
                    )}
                  </>
                )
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
                      kind={ticket.kind}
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
