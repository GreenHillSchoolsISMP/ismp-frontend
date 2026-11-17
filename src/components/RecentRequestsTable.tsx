import React from 'react';
import type { SupervisorRequest } from '../pages/SupervisorDashboard/supervisorRequests';

interface Props {
  requests: SupervisorRequest[];
  /** How many service requests exist in total, across every page. */
  total: number;
  loading?: boolean;
  error?: boolean;
  onView: (id: string) => void;
  onViewAll: () => void;
}

const statusClass = (status: string) =>
  `gh-status ${status.toLowerCase().replace(' ', '')}`;

export const RECENT_REQUESTS_PREVIEW_LIMIT = 5;

/** The newest service requests in the signed-in user's queue. */
export const RecentRequestsTable: React.FC<Props> = ({
  requests,
  total,
  loading = false,
  error = false,
  onView,
  onViewAll,
}) => (
  <div className="gh-card">
    <div className="gh-table-head">
      <h2>Recent Service Requests</h2>
      <span
        className="gh-recent-request-count"
        data-testid="recent-request-count"
        aria-label={`${total} service request${total === 1 ? '' : 's'}`}
      >
        {total}
      </span>
    </div>

    {loading ? (
      <p className="gh-muted" role="status">Loading service requests…</p>
    ) : error ? (
      <p className="gh-empty">Could not load service requests.</p>
    ) : requests.length === 0 ? (
      <p className="gh-empty">There are no service requests yet.</p>
    ) : (
      <div className="gh-table-wrap">
        <table className="gh-table">
          <thead>
            <tr>
              <th>ID</th><th>Title</th><th>Service</th><th>Department</th>
              <th>Campus</th><th>Status</th><th>Requested By</th>
              <th>Requested</th><th>Assignee</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {requests.slice(0, RECENT_REQUESTS_PREVIEW_LIMIT).map((request) => (
              <tr key={request.id} data-testid={`request-row-${request.id}`}>
                <td className="gh-id">{request.id}</td>
                <td>{request.title}</td>
                <td className="gh-muted">{request.service}</td>
                <td className="gh-muted">{request.department}</td>
                <td className="gh-muted">{request.campus}</td>
                <td>
                  <span className={statusClass(request.status)}>{request.status}</span>
                </td>
                <td className="gh-reporter">{request.reportedBy}</td>
                <td className="gh-muted">{request.requestedOn}</td>
                <td className="gh-assignee">{request.assigneeName || 'Unassigned'}</td>
                <td className="gh-row-actions">
                  <button
                    type="button"
                    className="gh-btn-outline"
                    data-testid={`request-open-${request.id}`}
                    aria-label={`Open request ${request.id}`}
                    onClick={() => onView(request.id)}
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}

    <button
      type="button"
      data-testid="view-all-requests"
      className="gh-view-all"
      onClick={onViewAll}
    >
      View all requests ›
    </button>
  </div>
);