import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ChevronDown,
  MapPin,
  RefreshCw,
  Ticket as TicketIcon,
  Trash2,
  Wrench,
} from 'lucide-react';
import { AppHeader } from '../../components/AppHeader';
import { BottomNav } from '../../components/BottomNav';
import { useTickets } from '../../context/AppDataContext';
import type { Ticket, TicketStatus } from '../../context/AppDataContext';
import { queryKeys } from '../../hooks/useCatalogue';
import { trackTicket } from '../../api/ismp';
import { formatRelative } from '../../utils/format';
import './Requests.css';

type FilterKey = 'all' | 'incident' | 'service';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'incident', label: 'Incidents' },
  { key: 'service', label: 'Service requests' },
];

/** Translate a backend status into the label the UI uses. */
function mapStatus(status: string | undefined, fallback: TicketStatus): TicketStatus {
  switch ((status ?? '').toUpperCase()) {
    case 'OPEN':
      return 'Received';
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'PENDING':
      return 'In Progress';
    case 'RESOLVED':
    case 'CLOSED':
      return 'Resolved';
    default:
      return fallback;
  }
}

function statusModifier(status: TicketStatus): string {
  return status.toLowerCase().replace(/\s+/g, '-');
}

export const Requests: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { tickets, deleteTicket } = useTickets();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Incident tickets can be looked up in the backend, so their status is
  // always shown from the API rather than from local state.
  const incidentTickets = useMemo(
    () => tickets.filter((ticket) => ticket.kind === 'incident'),
    [tickets]
  );

  const statusQueries = useQueries({
    queries: incidentTickets.map((ticket) => ({
      queryKey: queryKeys.ticketStatus(ticket.id),
      queryFn: () => trackTicket(ticket.id),
      retry: false,
      staleTime: 60_000,
    })),
  });

  const liveStatus = useMemo(() => {
    const map = new Map<string, string>();
    incidentTickets.forEach((ticket, index) => {
      const status = statusQueries[index]?.data?.status;
      if (status) map.set(ticket.id, status);
    });
    return map;
  }, [incidentTickets, statusQueries]);

  const refreshing = statusQueries.some((query) => query.isFetching);

  const visible = useMemo(() => {
    if (filter === 'all') return tickets;
    return tickets.filter((ticket) => ticket.kind === filter);
  }, [filter, tickets]);

  const counts = useMemo(
    () => ({
      all: tickets.length,
      incident: incidentTickets.length,
      service: tickets.filter((ticket) => ticket.kind === 'service').length,
    }),
    [tickets, incidentTickets]
  );

  const renderCard = (ticket: Ticket) => {
    const isOpen = expandedId === ticket.id;
    const Icon = ticket.kind === 'incident' ? AlertTriangle : Wrench;
    const status = mapStatus(liveStatus.get(ticket.id), ticket.status);

    return (
      <li key={ticket.id} className={`request-card${isOpen ? ' is-open' : ''}`}>
        <button
          type="button"
          className="request-card__head"
          aria-expanded={isOpen}
          onClick={() => setExpandedId(isOpen ? null : ticket.id)}
        >
          <span
            className={`request-card__icon request-card__icon--${ticket.kind}`}
          >
            <Icon size={17} aria-hidden="true" />
          </span>
          <span className="request-card__main">
            <span className="request-card__top">
              <span className="request-card__id">{ticket.id}</span>
              <span
                className={`status-pill status-pill--${statusModifier(status)}`}
              >
                {status}
              </span>
            </span>
            <span className="request-card__title">{ticket.title}</span>
            <span className="request-card__meta">
              {ticket.categoryName} · {formatRelative(ticket.createdAt)}
            </span>
          </span>
          <ChevronDown
            size={17}
            aria-hidden="true"
            className="request-card__chevron"
          />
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
            </dl>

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

        <div
          className="requests-filters"
          role="tablist"
          aria-label="Filter tickets"
        >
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

        {incidentTickets.length > 0 && (
          <button
            type="button"
            className="view-all requests-refresh"
            onClick={() =>
              incidentTickets.forEach((ticket) =>
                queryClient.invalidateQueries({
                  queryKey: queryKeys.ticketStatus(ticket.id),
                })
              )
            }
            disabled={refreshing}
          >
            <RefreshCw size={14} aria-hidden="true" />
            {refreshing ? 'Refreshing…' : 'Refresh status'}
          </button>
        )}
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
