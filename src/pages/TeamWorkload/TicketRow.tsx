import React from 'react';
import { Link } from 'react-router-dom';
import type { MetricTicket, WorkloadTicket } from '../../api/teamWorkload';
import { formatDate } from './workloadFormat';

interface TicketRowProps {
  ticket: WorkloadTicket | MetricTicket;
  /**
   * Opens the officer who has the ticket. Leave out where the officer is
   * already known (the officer's own list).
   */
  onOpenOfficer?: (officerId: number) => void;
}

/**
 * One ticket in a list: its number (a link to its page), what kind it is, its
 * state, whether it is overdue, and who has it. Used in an officer's own list
 * and in the list behind a summary card.
 */
export const TicketRow: React.FC<TicketRowProps> = ({ ticket, onOpenOfficer }) => {
  // `officer` is only there in the list behind a card; null means nobody has it.
  const holder = 'officer' in ticket ? ticket.officer : undefined;

  return (
    <li className={`tw-ticket${ticket.overdue ? ' is-overdue' : ''}`}>
      <div className="tw-ticket__top">
        <Link
          className="tw-ticket__number"
          to={`/officer/tickets/${encodeURIComponent(ticket.ticket_number)}`}
        >
          {ticket.ticket_number}
        </Link>
        <span className={`tw-tag tw-tag--${ticket.kind}`}>
          {ticket.kind === 'incident' ? 'Incident' : 'Service request'}
        </span>
        <span className="tw-tag">{ticket.state_label}</span>
        {ticket.priority && <span className="tw-tag">{ticket.priority}</span>}
        {ticket.overdue && <span className="tw-tag tw-tag--danger">Overdue</span>}
        {!ticket.accepted && holder !== null && ticket.state_label === 'Open' && (
          <span className="tw-tag tw-tag--warn">Not accepted yet</span>
        )}
      </div>
      <p className="tw-ticket__title">{ticket.title}</p>
      <p className="tw-ticket__meta">
        {holder !== undefined && (
          <>
            {holder === null ? (
              <strong className="tw-ticket__holder is-none">Not assigned to anyone</strong>
            ) : onOpenOfficer ? (
              <button
                type="button"
                className="tw-link-btn tw-ticket__holder"
                aria-label={`View the tickets of ${holder.name}`}
                onClick={() => onOpenOfficer(holder.id)}
              >
                {holder.name}
              </button>
            ) : (
              <strong className="tw-ticket__holder">{holder.name}</strong>
            )}
            {' · '}
          </>
        )}
        {[ticket.campus, ticket.department].filter(Boolean).join(' · ')}
        {' · '}Filed {formatDate(ticket.created_at)}
        {ticket.resolved_at
          ? ` · Completed ${formatDate(ticket.resolved_at)}`
          : ticket.due_at
            ? ` · Due ${formatDate(ticket.due_at)}`
            : ''}
      </p>
    </li>
  );
};

export default TicketRow;
