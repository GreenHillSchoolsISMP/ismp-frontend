import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Info,
  Search,
  Ticket as TicketIcon,
  Wrench,
} from 'lucide-react';
import { PageHeader } from '../../components/PageHeader';
import { BottomNav } from '../../components/BottomNav';
import { AwaitingCertificatesSection } from '../../components/AwaitingCertificatesCard';
import { Modal } from '../../components/Modal';
import {
  useDepartments,
  useHelpContent,
  usePopularFaqs,
} from '../../hooks/useCatalogue';
import { trackTicket as trackTicketApi } from '../../api/ismp';
import { toApiError } from '../../api/client';
import type { TrackTicketDto } from '../../api/types';
import { useTickets } from '../../context/AppDataContext';
import './Home.css';

type LookupState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'missing'; query: string }
  | { status: 'error'; message: string }
  | { status: 'found'; ticket: TrackTicketDto };

/** Number of backend FAQs surfaced in the "Popular questions" list. */
const POPULAR_FAQ_LIMIT = 4;

function statusClass(status: string): string {
  return status.toLowerCase().replace(/_/g, '-').replace(/\s+/g, '-');
}

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { departments } = useDepartments();
  const { tickets } = useTickets();
  const {
    faqs: popularFaqs,
    isLoading: popularFaqsLoading,
    isError: popularFaqsError,
    refetch: refetchPopularFaqs,
  } = usePopularFaqs();

  const [ticketNumber, setTicketNumber] = useState('');
  const [lookup, setLookup] = useState<LookupState>({ status: 'idle' });
  const [infoKey, setInfoKey] = useState<'incident' | 'service' | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const infoQuery = useHelpContent(
    infoKey === 'incident'
      ? 'report-incident'
      : infoKey === 'service'
        ? 'request-service'
        : ''
  );

  const handleTrack = async (event: React.FormEvent) => {
    event.preventDefault();
    const query = ticketNumber.trim();
    if (!query) return;

    setLookup({ status: 'loading' });
    try {
      const ticket = await trackTicketApi(query);
      setLookup({ status: 'found', ticket });
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.status === 404) {
        setLookup({ status: 'missing', query });
      } else {
        setLookup({
          status: 'error',
          message: apiError.message || 'Could not reach the ticket service.',
        });
      }
    }
  };

  return (
    <div className="home-wrapper">
      <PageHeader title="Help desk" />

      <AwaitingCertificatesSection />

      <h2 className="greeting">What do you need help with today?</h2>

      {/* ------------------------------- Track ticket ---------------------- */}
      <section className="track-section" aria-labelledby="track-label">
        <label className="track-label" id="track-label" htmlFor="track-input">
          Track Ticket
        </label>

        <form className="track-input-group field-box" onSubmit={handleTrack}>
          <TicketIcon size={20} className="ticket-icon" aria-hidden="true" />
          <input
            id="track-input"
            type="text"
            placeholder="Enter ticket number..."
            value={ticketNumber}
            onChange={(event) => setTicketNumber(event.target.value)}
            aria-label="Ticket number"
          />
          <button className="track-btn" type="submit">
            Track <Search size={16} aria-hidden="true" />
          </button>
        </form>

        {lookup.status === 'loading' && (
          <p className="track-feedback" role="status">
            Looking up your ticket…
          </p>
        )}

        {lookup.status === 'missing' && (
          <p className="track-feedback track-feedback--error" role="status">
            No ticket found for &ldquo;{lookup.query}&rdquo;. Check the number
            and try again.
          </p>
        )}

        {lookup.status === 'error' && (
          <p className="track-feedback track-feedback--error" role="alert">
            {lookup.message}
          </p>
        )}

        {lookup.status === 'found' && (
          <div className="track-result" role="status">
            <div className="track-result__head">
              <span className="track-result__id">
                {lookup.ticket.ticket_number}
              </span>
              <span
                className={`status-pill status-pill--${statusClass(
                  lookup.ticket.status
                )}`}
              >
                {lookup.ticket.status.replace(/_/g, ' ')}
              </span>
            </div>
            <p className="track-result__title">{lookup.ticket.title}</p>
            <p className="track-result__meta">
              {lookup.ticket.category_name}
              {lookup.ticket.department_name
                ? ` · ${lookup.ticket.department_name}`
                : ''}
            </p>
            <p className="track-result__meta">
              {lookup.ticket.progress_message}
            </p>
            <p className="track-result__meta">
              Priority {lookup.ticket.priority} · SLA {lookup.ticket.sla}
            </p>
            <div className="track-result__actions">
              <button
                type="button"
                className="track-result__link"
                onClick={() =>
                  navigate(`/tickets/${lookup.ticket.ticket_number}`)
                }
              >
                View ticket details <ChevronRight size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="track-result__link"
                onClick={() => navigate('/requests')}
              >
                View all my requests <ChevronRight size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* ----------------------------- Action cards ------------------------ */}
      <div className="action-cards">
        <div className="card card-dark">
          <button
            type="button"
            className="card-hit-area"
            aria-label="Report an incident"
            onClick={() => navigate('/report-incident')}
          />
          <div className="icon-wrapper">
            <AlertTriangle size={24} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h3>
            Report
            <br />
            Incident
          </h3>
          <div className="card-footer">
            <button
              type="button"
              className="learn-more"
              onClick={() => setInfoKey('incident')}
            >
              <span className="info-dot" aria-hidden="true">
                <Info size={13} />
              </span>
              Learn more
            </button>
            <button
              type="button"
              className="arrow-btn"
              aria-label="Go to incident categories"
              onClick={() => navigate('/report-incident')}
            >
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="card card-light">
          <button
            type="button"
            className="card-hit-area"
            aria-label="Request a service"
            onClick={() => navigate('/request-service')}
          />
          <div className="icon-wrapper">
            <Wrench size={24} strokeWidth={2.5} aria-hidden="true" />
          </div>
          <h3>
            Request
            <br />
            Service
          </h3>
          <div className="card-footer">
            <button
              type="button"
              className="learn-more"
              onClick={() => setInfoKey('service')}
            >
              <span className="info-dot" aria-hidden="true">
                <Info size={13} />
              </span>
              Learn more
            </button>
            <button
              type="button"
              className="arrow-btn"
              aria-label="Go to service categories"
              onClick={() => navigate('/request-service')}
            >
              <ArrowRight size={18} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* --------------------------------- FAQs --------------------------- */}
      <div className="faqs-header">
        <h2>FAQs</h2>
        <button
          type="button"
          className="view-all"
          onClick={() => navigate('/faqs')}
        >
          View all <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      <p className="faqs-hint">Answers and help for every department.</p>

      <div className="faqs-grid">
        {departments.map((department) => (
          <button
            key={department.id}
            type="button"
            className="faq-item"
            onClick={() => navigate(`/faqs/${department.id}`)}
          >
            <span className="faq-label">{department.shortName}</span>
            <span className="faq-image-container">
              <img src={department.image} alt="" loading="lazy" />
              <span className="faq-overlay">
                <span>{department.tagline}</span>
              </span>
            </span>
          </button>
        ))}
      </div>

      {/* --------------------------- Popular questions --------------------- */}
      <h2 className="popular-title">Popular questions</h2>
      <div className="popular-list">
        {popularFaqsLoading && (
          <p className="track-feedback" role="status">
            Loading popular questions…
          </p>
        )}
        {popularFaqsError && (
          <div className="track-feedback track-feedback--error" role="alert">
            <p>Popular questions are unavailable right now.</p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={refetchPopularFaqs}
            >
              Try again
            </button>
          </div>
        )}
        {!popularFaqsLoading &&
          !popularFaqsError &&
          popularFaqs.length === 0 && (
            <p className="track-feedback" role="status">
              No popular questions are available right now.
            </p>
          )}
        {!popularFaqsLoading &&
          !popularFaqsError &&
          popularFaqs.slice(0, POPULAR_FAQ_LIMIT).map((faq, index) => {
            const isOpen = openFaq === index;
            return (
              <div
                key={faq.id}
                className={`popular-item${isOpen ? ' is-open' : ''}`}
              >
                <button
                  type="button"
                  className="popular-question"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? null : index)}
                >
                  <span>{faq.question}</span>
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
                {isOpen && <p className="popular-answer">{faq.answer}</p>}
              </div>
            );
          })}
      </div>

      {tickets.length > 0 && (
        <div className="home-stats">
          <Clock size={16} aria-hidden="true" />
          <span>
            {tickets.length} ticket{tickets.length === 1 ? '' : 's'} on record ·{' '}
            {tickets.filter((ticket) => ticket.status === 'Resolved').length}{' '}
            resolved
          </span>
          <CheckCircle2 size={16} aria-hidden="true" />
        </div>
      )}

      <BottomNav />

      {/* ------------------------------ Info modal ------------------------- */}
      <Modal
        open={infoKey !== null}
        onClose={() => setInfoKey(null)}
        title={infoQuery.data?.title ?? ''}
        variant="sheet"
      >
        {infoQuery.data && (
          <div className="info-body">
            <p className="info-intro">{infoQuery.data.text}</p>
            <ul className="info-points">
              {infoQuery.data.sections.map((section) => (
                <li key={section.heading}>
                  <strong>{section.heading}:</strong> {section.text}
                </li>
              ))}
            </ul>
          </div>
        )}
        {infoQuery.isLoading && (
          <p className="track-feedback" role="status">
            Loading help content…
          </p>
        )}
        {infoQuery.isError && (
          <div className="track-feedback track-feedback--error" role="alert">
            <p>Help content is unavailable right now.</p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void infoQuery.refetch()}
            >
              Try again
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Home;
