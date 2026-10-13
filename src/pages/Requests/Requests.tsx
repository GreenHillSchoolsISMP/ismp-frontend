import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronDown,
  MapPin,
  Ticket as TicketIcon,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useTickets } from '../../context/AppDataContext';
import type { Ticket, TicketStatus } from '../../context/AppDataContext';
import { formatRelative } from '../../utils/format';
import './Requests.css';

type FilterKey = 'all' | 'incident' | 'service';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'incident', label: 'Incidents' },
  { key: 'service', label: 'Service requests' },
];

function statusModifier(status: TicketStatus): string {
  return status.toLowerCase().replace(/\s+/g, '-');
}

export const Requests: React.FC = () => {
  const navigate = useNavigate();
  const { tickets, deleteTicket } = useTickets();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const visible = useMemo(() => {
    if (filter === 'all') return tickets;
    return tickets.filter((ticket) => ticket.kind === filter);
  }, [filter, tickets]);

  const counts = useMemo(
    () => ({
      all: tickets.length,
      incident: tickets.filter((ticket) => ticket.kind === 'incident').length,
      service: tickets.filter((ticket) => ticket.kind === 'service').length,
    }),
    [tickets]
  );

  const renderCard = (ticket: Ticket) => {
    const isOpen = expandedId === ticket.id;
    const Icon = ticket.kind === 'incident' ? AlertTriangle : Wrench;

    return (
      <li key={ticket.id} className={`request-card${isOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="request-card__head"
          aria-expanded={isOpen}
          onClick={() => setExpandedId(isOpen ? null : ticket.id)}
        >
          <span className={`request-card__icon request-card__icon--${ticket.kind}`}>
            <Icon size={17} aria-hidden="true" />
          </span>
          <span className="request-card__main">
            <span className="request-card__top">
              <span className="request-card__id">{ticket.id}</span>
              <span className={`status-pill status-pill--${statusModifier(ticket.status)}`}>
                {ticket.status}
              </span>
            </span>
            <span className="request-card__title">{ticket.title}</span>
            <span className="request-card__meta">
              {ticket.categoryName} · {formatRelative(ticket.createdAt)}
            </span>
          </span>
          <ChevronDown size={17} aria-hidden="true" className="request-card__chevron" />
        </button>

        {isOpen && (
          <div className="request-card__body">
            <p className="request-card__description">{ticket.description}</p>
            <dl className="request-card__facts">
              <div>
                <dt>Category</dt>
                <dd>{ticket.subcategory}</dd>
              </div>
              <div>
                <dt>Location</dt>
                <dd>
                  <MapPin size={12} aria-hidden="true" /> {ticket.location}
                </dd>
              </div>
              <div>
                <dt>Campus</dt>
                <dd>{ticket.campus}</dd>
              </div>
              {ticket.urgency && (
                <div>
                  <dt>Urgency</dt>
                  <dd>{ticket.urgency} Priority</dd>
                </div>
              )}
              {ticket.quantity !== undefined && (
                <div>
                  <dt>Quantity</dt>
                  <dd>{ticket.quantity} units</dd>
                </div>
              )}
              {ticket.requestedDate && (
                <div>
                  <dt>Needed By</dt>
                  <dd>{ticket.requestedDate}</dd>
                </div>
              )}
              {ticket.accessRequirements && (
                <div>
                  <dt>Access Needed</dt>
                  <dd>{ticket.accessRequirements}</dd>
                </div>
              )}
            </dl>
            {ticket.justification && (
              <p className="request-card__justification" style={{ fontSize: '0.825rem', color: 'var(--text-2)', marginTop: '0.5rem', background: 'var(--surface-alt)', padding: '0.5rem 0.75rem', borderRadius: '8px' }}>
                <strong>Business Justification:</strong> {ticket.justification}
              </p>
            )}

            <div className="request-card__actions">
              <button
                type="button"
                className="btn btn-danger request-card__delete"
                onClick={() => {
                  deleteTicket(ticket.id);
                  setExpandedId(null);
                }}
              >
                <Trash2 size={14} aria-hidden="true" />
                Move to bin
              </button>
            </div>
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="page-shell requests-page">
      <AppHeader />

      <header className="requests-head">
        <h1 className="page-title">My Requests</h1>
        <p className="page-subtitle">
          {tickets.length === 0
            ? 'Nothing tracked yet.'
            : `${counts.incident} incident${
                counts.incident === 1 ? '' : 's'
              } and ${counts.service} service request${
                counts.service === 1 ? '' : 's'
              }.`}
        </p>

        <div className="requests-filters" role="tablist" aria-label="Filter tickets">
          {FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              className={`requests-filter${
                filter === item.key ? ' is-active' : ''
              }`}
              onClick={() => setFilter(item.key)}
            >
              {item.label}
              <span className="requests-filter__count">{counts[item.key]}</span>
            </button>
          ))}
        </div>
      </header>

      {visible.length === 0 ? (
        <div className="empty-state">
          <TicketIcon size={26} aria-hidden="true" />
          <h3>No tickets to show</h3>
          <p>
            When you report an incident or request a service, the ticket appears
            here so you can follow its progress.
          </p>
          <div className="requests-empty-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => navigate('/report-incident')}
            >
              Report an incident
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/request-service')}
            >
              Request a service
            </button>
          </div>
        </div>
      ) : (
        <ul className="requests-list">{visible.map(renderCard)}</ul>
      )}

      <BottomNav />
    </div>
  );
};

export default Requests;
