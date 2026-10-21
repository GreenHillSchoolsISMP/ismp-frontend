import React, { useMemo, useState } from 'react';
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
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { Modal } from '../../components/Modal';
import { DEPARTMENTS } from '../../data/departments';
import { INFO_CONTENT, POPULAR_FAQS } from '../../data/content';
import { useTickets } from '../../context/AppDataContext';
import { formatRelative } from '../../utils/format';
import './Home.css';

type LookupState =
  | { status: 'idle' }
  | { status: 'missing'; query: string }
  | { status: 'found'; ticketId: string };

const Home: React.FC = () => {
  const navigate = useNavigate();
  const { tickets, trackTicket } = useTickets();

  const [ticketNumber, setTicketNumber] = useState('');
  const [lookup, setLookup] = useState<LookupState>({ status: 'idle' });
  const [infoKey, setInfoKey] = useState<'incident' | 'service' | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const recentTickets = useMemo(() => tickets.slice(0, 3), [tickets]);
  const foundTicket =
    lookup.status === 'found'
      ? tickets.find((ticket) => ticket.id === lookup.ticketId)
      : undefined;

  const handleTrack = (event: React.FormEvent) => {
    event.preventDefault();
    const match = trackTicket(ticketNumber);

    if (match) {
      setLookup({ status: 'found', ticketId: match.id });
    } else {
      setLookup({ status: 'missing', query: ticketNumber.trim() });
    }
  };

  return (
    <div className="home-wrapper">
      <AppHeader showAvatar={false} />

      <h2 className="greeting">What do you need help with today?</h2>

      {/* ------------------------------- Track ticket ---------------------- */}
      <section className="track-section" aria-labelledby="track-label">
        <label className="track-label" id="track-label" htmlFor="track-input">
          Track Ticket
        </label>

        <form className="track-input-group" onSubmit={handleTrack}>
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

        {lookup.status === 'missing' && (
          <p className="track-feedback track-feedback--error" role="status">
            No ticket found for &ldquo;{lookup.query || 'that number'}&rdquo;.
            Check the number and try again.
          </p>
        )}

        {lookup.status === 'found' && foundTicket && (
          <div className="track-result" role="status">
            <div className="track-result__head">
              <span className="track-result__id">{foundTicket.id}</span>
              <span
                className={`status-pill status-pill--${foundTicket.status
                  .toLowerCase()
                  .replace(' ', '-')}`}
              >
                {foundTicket.status}
              </span>
            </div>
            <p className="track-result__title">{foundTicket.title}</p>
            <p className="track-result__meta">
              {foundTicket.categoryName} ·{' '}
              {formatRelative(foundTicket.createdAt)}
            </p>
            <button
              type="button"
              className="track-result__link"
              onClick={() => navigate('/requests')}
            >
              View all my requests <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        )}

        {lookup.status === 'idle' && recentTickets.length > 0 && (
          <div className="track-recent">
            <span className="track-recent__label">Recent:</span>
            {recentTickets.map((ticket) => (
              <button
                key={ticket.id}
                type="button"
                className="track-chip"
                onClick={() => setTicketNumber(ticket.id)}
              >
                {ticket.id}
              </button>
            ))}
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
          <p>Something isn&apos;t right? Let us know.</p>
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
          <p>Need something done? Submit a request.</p>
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

      {/* ----------------------------- Campus Lead Portal ----------------- */}
      <div className="lead-portal-card">
        <div className="lead-portal-card__info">
          <span className="lead-portal-badge">Staff & Operations</span>
          <h3>Campus Action Officer Dashboard</h3>
          <p>Real-time incident triage, SLA tracking, and team ticket allocation.</p>
        </div>
        <button
          type="button"
          className="lead-portal-btn"
          onClick={() => navigate('/dashboard')}
        >
          Open Dashboard <ArrowRight size={16} aria-hidden="true" />
        </button>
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
        {DEPARTMENTS.map((department) => (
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
        {POPULAR_FAQS.map((faq, index) => {
          const isOpen = openFaq === index;
          return (
            <div
              key={faq.q}
              className={`popular-item${isOpen ? ' is-open' : ''}`}
            >
              <button
                type="button"
                className="popular-question"
                aria-expanded={isOpen}
                onClick={() => setOpenFaq(isOpen ? null : index)}
              >
                <span>{faq.q}</span>
                <ChevronDown size={18} aria-hidden="true" />
              </button>
              {isOpen && <p className="popular-answer">{faq.a}</p>}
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
        title={infoKey ? INFO_CONTENT[infoKey].title : ''}
        variant="sheet"
      >
        {infoKey && (
          <div className="info-body">
            <p className="info-intro">{INFO_CONTENT[infoKey].intro}</p>
            <ul className="info-points">
              {INFO_CONTENT[infoKey].points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="info-footnote">{INFO_CONTENT[infoKey].examples}</p>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Home;