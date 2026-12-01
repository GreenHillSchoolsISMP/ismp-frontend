import React from 'react';
import { RecentTicket, Technician } from '../types';
import { TicketFilterBar, useTicketList } from './TicketFilterBar';
import { rowOpen } from '../utils/rowOpen';

interface Props {
  tickets: RecentTicket[];
  /** The real people tickets can be assigned to; the assignee filter offers them. */
  technicians?: Technician[];
  onView: (id: string) => void;
}

const badge = (p: string) => `gh-badge ${p.toLowerCase()}`;
const statusCls = (s: string) => `gh-status ${s.toLowerCase().replace(' ', '')}`;

export const RecentTicketsTable: React.FC<Props> = ({
  tickets, technicians, onView,
}) => {
  const list = useTicketList(tickets, technicians);

  return (
  <div className="gh-card">
    <div className="gh-table-head">
      <h2>Recent Tickets</h2>
      <span className="gh-muted" data-testid="recent-ticket-count">
        {list.rows.length} of {tickets.length}
      </span>
    </div>
    <TicketFilterBar list={list} />
    <div className="gh-table-wrap">
      <table className="gh-table">
        <thead>
          <tr>
            <th>ID</th><th>Title</th><th>Department</th><th>Campus</th>
            <th>Priority</th><th>Status</th><th>Reported By</th><th>Reported On</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {list.rows.map((t) => (
            <tr key={t.id} data-testid={`recent-row-${t.id}`} {...rowOpen(() => onView(t.id))}>
              <td className="gh-id">
                <button type="button" className="gh-ticket-link" onClick={() => onView(t.id)}>
                  {t.id}
                </button>
              </td>
              <td>{t.title}</td>
              <td className="gh-muted">{t.department}</td>
              <td className="gh-muted">{t.campus}</td>
              <td>
                <span data-testid={`recent-priority-${t.id}`} className={badge(t.priority)}>
                  {t.priority}
                </span>
              </td>
              <td>
                <span data-testid={`recent-status-${t.id}`} className={statusCls(t.status)}>
                  {t.status}
                </span>
                {t.escalated && <span className="gh-escalated">Escalated</span>}
              </td>
              <td className="gh-reporter">{t.reportedBy}</td>
              <td className="gh-muted">{t.reportedOn}</td>
              <td className="gh-row-actions">
                <button
                  type="button"
                  data-testid={`ticket-actions-${t.id}`}
                  className="gh-btn-outline"
                  aria-label={`Open ticket ${t.id}`}
                  onClick={() => onView(t.id)}
                >
                  Open
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    {list.rows.length === 0 && <p className="gh-empty">No tickets match these filters.</p>}
  </div>
  );
};
