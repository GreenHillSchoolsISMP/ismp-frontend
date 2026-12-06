import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Paperclip, Ticket as TicketIcon, X } from 'lucide-react';
import { PageBanner } from '../components/PageBanner';
import { BottomNav } from '../components/BottomNav';
import { TicketTracker } from '../components/TicketTracker/TicketTracker';
import { fromStaffTicket } from '../components/TicketTracker/adapters';
import type { StaffUpdateInput } from '../components/TicketTracker/adapters';
import { useTickets } from '../context/AppDataContext';
import type { Ticket } from '../context/AppDataContext';
import {
  addTicketCommunication,
  useTicketCommunications,
} from '../utils/ticketCommunications';
import '../styles/brand.css';
import './incidentreportticket.css';

/** Detail view for a single ticket, drawn with the shared ticket tracker. */
export default function TicketDetailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { ticketId = '' } = useParams<{ ticketId: string }>();
  /** Where the person came from (the notifications page, say); the X goes back there. */
  const from = (location.state as { from?: string } | null)?.from ?? '/requests';
  const closeTicket = () => navigate(from);
  const { tickets } = useTickets();
  const ticketCommunications = useTicketCommunications();
  const [feedback, setFeedback] = useState('');
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const ticket = useMemo<Ticket | undefined>(
    () =>
      tickets.find(
        (item) => item.id.toLowerCase() === ticketId.trim().toLowerCase()
      ),
    [tickets, ticketId]
  );

  if (!ticket) {
    return (
      <div className="page-shell ticket-page">
        <PageBanner title="Your ticket" subtitle="We could not find this ticket." />

        <div className="empty-state">
          <TicketIcon size={26} aria-hidden="true" />
          <h3>Ticket not found</h3>
          <p>
            We couldn&apos;t find a ticket with the reference
            {ticketId ? ` “${ticketId}”` : ''}. It may have been submitted on
            another device.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => navigate('/requests')}
          >
            View my requests
          </button>
        </div>

        <BottomNav />
      </div>
    );
  }

  const updates: StaffUpdateInput[] = ticketCommunications
    .filter((entry) => entry.ticketId === ticket.id)
    .map((entry) => ({
      id: entry.id,
      message: entry.message,
      author: `${entry.author} · ${entry.action}`,
      at: entry.createdAt,
    }));

  const view = fromStaffTicket(ticket, { updates });

  const submitFeedback = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!feedback.trim()) return;
    try {
      addTicketCommunication({
        ticketId: ticket.id,
        author: 'Ticket submitter',
        type: 'feedback',
        action: 'Feedback',
        message: feedback,
      });
      setFeedback('');
      setFeedbackError(null);
    } catch (error) {
      setFeedbackError(
        error instanceof Error ? error.message : 'Could not send your feedback.'
      );
    }
  };

  return (
    <div className="page-shell ticket-page">
      <PageBanner title="Your ticket" subtitle="Progress, updates and feedback." />

      <div className="ticket-close-row">
        <button
          type="button"
          className="ticket-close"
          onClick={closeTicket}
          aria-label="Close ticket details"
          title="Close"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <TicketTracker variant="staff" titleLevel={1} ticket={view} />

      <section
        className="tt gh-brand ticket-feedback"
        aria-label="Ticket updates and feedback"
      >
        <h2 className="tt-card-title">Updates and feedback</h2>

        <form className="ticket-feedback__form" onSubmit={submitFeedback}>
          <label
            className="ticket-feedback__label"
            htmlFor="ticket-feedback-message"
          >
            Send feedback about this ticket
          </label>
          <textarea
            id="ticket-feedback-message"
            data-testid="ticket-feedback-message"
            className="ticket-feedback__input"
            value={feedback}
            onChange={(event) => setFeedback(event.currentTarget.value)}
            placeholder="Share feedback or ask a question about this ticket..."
            rows={3}
          />
          {feedbackError && (
            <p className="ticket-feedback__error" role="alert">
              {feedbackError}
            </p>
          )}
          <button
            type="submit"
            className="btn ticket-feedback__submit"
            data-testid="ticket-feedback-submit"
            disabled={!feedback.trim()}
          >
            Send feedback
          </button>
        </form>
      </section>

      <div className="ticket-actions">
        <button
          type="button"
          className="btn btn-ghost btn-block"
          onClick={() => navigate('/requests')}
        >
          <Paperclip size={16} aria-hidden="true" />
          Back to my requests
        </button>
        <button
          type="button"
          className="btn btn-primary btn-block"
          onClick={() =>
            navigate(
              ticket.kind === 'incident' ? '/report-incident' : '/request-service'
            )
          }
        >
          {ticket.kind === 'incident'
            ? 'Report another incident'
            : 'Request another service'}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <BottomNav />
    </div>
  );
}