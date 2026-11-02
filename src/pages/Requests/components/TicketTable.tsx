import { ChevronRight } from 'lucide-react';
import type { Ticket } from '../requestTypes';
import { formatDate, kindLabel, needsReporterAction } from '../requestFormat';
import { StatusPill } from './StatusPill';
import { TypeBadge } from './TypeBadge';

interface TicketTableProps {
  tickets: Ticket[];
  onSelect: (ticket: Ticket) => void;
}

/**
 * The request history table. On narrow screens the type, location, date and
 * assignee columns collapse into a single meta line under the title.
 */
export function TicketTable({ tickets, onSelect }: TicketTableProps) {
  return (
    <div className="ticket-table-wrap">
      <table className="ticket-table">
        <caption className="sr-only">
          Your reported incidents and submitted service requests, newest first
        </caption>
        <thead>
          <tr>
            <th scope="col" className="col-id">
              ID
            </th>
            <th scope="col">Title</th>
            <th scope="col" className="col-type">
              Type
            </th>
            <th scope="col" className="col-location">
              Location
            </th>
            <th scope="col">Status</th>
            <th scope="col" className="col-requested">
              Requested
            </th>
            <th scope="col" className="col-assignee">
              Assignee
            </th>
            <th scope="col">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => {
            const needsAction = needsReporterAction(ticket);

            return (
              <tr
                key={ticket.id}
                className={needsAction ? 'has-action' : undefined}
                tabIndex={0}
                aria-label={`Open ${ticket.id} ${ticket.title}`}
                onClick={() => onSelect(ticket)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return;
                  event.preventDefault();
                  onSelect(ticket);
                }}
              >
                <td className="ticket-table__id col-id">{ticket.id}</td>
                <td>
                  <span className="ticket-cell__mobile-id">{ticket.id}</span>
                  <span className="ticket-cell__title">{ticket.title}</span>
                  <span className="ticket-cell__sub">{ticket.category}</span>
                  <span className="ticket-cell__mobile-meta">
                    {kindLabel(ticket.kind)} · {ticket.location} ·{' '}
                    {formatDate(ticket.requestedAt)}
                  </span>
                </td>
                <td className="col-type">
                  <TypeBadge kind={ticket.kind} />
                </td>
                <td className="col-location">{ticket.location}</td>
                <td>
                  <span className="status-cell">
                    <StatusPill status={ticket.status} compact />
                    {needsAction && (
                      <span className="action-chip">Action needed</span>
                    )}
                  </span>
                </td>
                <td className="col-requested">
                  {formatDate(ticket.requestedAt)}
                </td>
                <td className="col-assignee">
                  <span className="assignee">
                    {ticket.assignee ? (
                      <>
                        <span className="assignee__avatar" aria-hidden="true">
                          {ticket.assignee.initials}
                        </span>
                        <span className="assignee__name">
                          {ticket.assignee.name}
                        </span>
                      </>
                    ) : (
                      <span className="assignee__name">—</span>
                    )}
                  </span>
                </td>
                <td className="ticket-table__chevron">
                  <button
                    type="button"
                    className="row-open"
                    aria-label={`View details for ${ticket.id} ${ticket.title}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelect(ticket);
                    }}
                  >
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
