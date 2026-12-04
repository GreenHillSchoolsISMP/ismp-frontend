import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useTicketRefresh } from '../../context/AppDataContext';
import {
  fetchTicketFeedback,
  submitTicketFeedback,
  ticketResolution,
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

export default function ReporterFeedback() {
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<TicketFeedbackDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [conflict, setConflict] = useState<AlreadyClosedConflict | null>(null);
  const [changing, setChanging] = useState(false);
  const refreshTickets = useTicketRefresh();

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

  /**
   * The button can be pressed twice. Whichever request loses is told the
   * ticket is closed already, which ends on the same calm screen as loading a
   * closed ticket instead of an error.
   */
  const resolution = useMemo<ResolutionActions>(() => {
    const actions = ticketResolution(ticketId);
    // Closing changes the answer the ticket list gives, so the list is
    // re-read as soon as the change is seen here.
    const done = () => refreshTickets();
    return {
      confirm: async () => {
        try {
          await actions.confirm();
        } catch (cause) {
          const alreadyClosed = alreadyClosedConflict(cause);
          if (alreadyClosed === null) throw cause;
          setConflict(alreadyClosed);
        }
        done();
      },
      reopen: async (reason: string) => {
        await actions.reopen(reason);
        done();
      },
    };
  }, [ticketId, refreshTickets]);

  // Only a resolved ticket can still be closed or reopened.
  const canDecide = ticket?.status === 'RESOLVED';
  const isClosed =
    ticket !== null && (ticket.status === 'CLOSED' || conflict !== null);
  const closedBy =
    ticket?.status === 'CLOSED' ? ticket.closed_by : (conflict?.closedBy ?? null);

  const save = async (rating: number, comment: string) => {
    await submitTicketFeedback(ticketId, { rating, comment });
  };

  return (
    <div className="page-shell reporter-feedback-page">
      <AppHeader title="Feedback" subtitle="Tell us how we handled your ticket." />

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
              <h2 id="feedback-title" className="reporter-feedback__title">
                How did we do?
              </h2>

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
                      You have already rated this ticket. Thank you.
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
                      kind={ticket.kind}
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
