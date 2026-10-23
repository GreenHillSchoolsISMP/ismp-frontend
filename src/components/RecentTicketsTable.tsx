import React from 'react';
import { RecentTicket } from '../types';

interface Props {
  tickets: RecentTicket[];
  onView: (id: string) => void;
}

const badge = (p: string) => `gh-badge ${p.toLowerCase()}`;
const statusCls = (s: string) => `gh-status ${s.toLowerCase().replace(' ', '')}`;

export const RecentTicketsTable: React.FC<Props> = ({
  tickets, onView,
}) => {
  return (
  <div className="gh-card">
    <div className="gh-table-head">
      <h2 style={{ textTransform: 'uppercase', fontSize: 11, color: '#6B7280' }}>Recent Tickets</h2>
      <div className="gh-filters">
        {['All', 'P1', 'P2', 'P3', 'P4'].map((f) => (
          <button key={f} className="gh-filter">{f}</button>
        ))}
        <button className="gh-filter">Today ▾</button>
      </div>
    </div>
    <div className="gh-table-wrap">
      <table className="gh-table">
        <thead>
          <tr>
            <th>ID</th><th>Title</th><th>Department</th><th>Campus</th>
            <th>Priority</th><th>Status</th><th>Reported By</th><th>Reported On</th><th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((t) => (
            <tr key={t.id} data-testid={`recent-row-${t.id}`}>
              <td className="gh-id">{t.id}</td>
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
  </div>
  );
};
