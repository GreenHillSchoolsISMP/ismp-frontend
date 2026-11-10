import React, { useMemo, useState } from 'react';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import { Modal } from '../../components/Modal';
import {
  AUDIT_ACTIONS,
  auditActionMeta,
  auditFieldLabel,
  useAuditLog,
  type AuditEntry,
  type AuditActionType,
} from '../../utils/auditLog';
import './AuditLog.css';

const ACTION_OPTIONS = Object.keys(AUDIT_ACTIONS) as AuditActionType[];

const TIMESTAMP_DATE = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const TIMESTAMP_TIME = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
  timeZoneName: 'short',
});

const TIMESTAMP_EXACT = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'full',
  timeStyle: 'long',
});

/**
 * An audit entry is only useful if it says exactly when something happened, so
 * the moment is shown to the second with its zone, and the full string is kept
 * in a tooltip for anyone who needs it spelled out.
 */
function formatTimestamp(timestamp: string) {
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) {
    return null;
  }

  const moment = new Date(parsed);
  return {
    date: TIMESTAMP_DATE.format(moment),
    time: TIMESTAMP_TIME.format(moment),
    exact: TIMESTAMP_EXACT.format(moment),
  };
}

/**
 * Administrator view of the immutable ticket audit trail.
 *
 * Nothing on this page can change an entry: it only searches and filters what
 * the backend recorded, newest first.
 */
export const AuditLog: React.FC = () => {
  const [search, setSearch] = useState('');
  const [actionType, setActionType] = useState<AuditActionType | 'all'>('all');
  const [actor, setActor] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null);

  const query = useMemo(
    () => ({ search, actionType, actor, startDate, endDate, page }),
    [search, actionType, actor, startDate, endDate, page]
  );
  const { entries, actors, loading, source, total, pageCount } = useAuditLog(query);

  const filtered =
    search.trim() !== '' ||
    actionType !== 'all' ||
    actor !== '' ||
    startDate !== '' ||
    endDate !== '';

  return (
    <DashboardLayout
      title="Audit Log"
      subtitle="Administrator | Every ticket modification, newest first"
    >
      <div className="gh-section-head">
        <h2>Ticket audit log</h2>
        <span className="audit-readonly" data-testid="audit-readonly">
          <Lock size={14} aria-hidden="true" />
          Read-only · entries cannot be edited or deleted
        </span>
      </div>

      <div className="gh-card">
        <div className="gh-table-head audit-toolbar">
          <h2>Recorded changes</h2>

          <div className="audit-controls">
            <label className="gh-sr-only" htmlFor="audit-search">
              Search the audit log
            </label>
            <div className="audit-search">
              <Search size={14} aria-hidden="true" />
              <input
                id="audit-search"
                data-testid="audit-search"
                type="search"
                placeholder="Search ticket, field, action or person"
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
              />
            </div>

            <label className="gh-sr-only" htmlFor="audit-action-filter">
              Filter by action type
            </label>
            <select
              id="audit-action-filter"
              data-testid="audit-action-filter"
              className="gh-select"
              value={actionType}
              onChange={(event) =>
                setActionType(
                  event.currentTarget.value as AuditActionType | 'all'
                )
              }
            >
              <option value="all">All actions</option>
              {ACTION_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {AUDIT_ACTIONS[option].label}
                </option>
              ))}
            </select>

            <label className="gh-sr-only" htmlFor="audit-actor-filter">
              Filter by actor
            </label>
            <select
              id="audit-actor-filter"
              data-testid="audit-actor-filter"
              className="gh-select"
              value={actor}
              onChange={(event) => setActor(event.currentTarget.value)}
            >
              <option value="">All actors</option>
              {actors.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <label className="audit-date">
              From
              <input
                type="date"
                aria-label="Start date"
                data-testid="audit-start-date"
                value={startDate}
                max={endDate || undefined}
                onChange={(event) => setStartDate(event.currentTarget.value)}
              />
            </label>
            <label className="audit-date">
              To
              <input
                type="date"
                aria-label="End date"
                data-testid="audit-end-date"
                value={endDate}
                min={startDate || undefined}
                onChange={(event) => setEndDate(event.currentTarget.value)}
              />
            </label>
          </div>
        </div>

        {!loading && source === 'device' && (
          <p className="audit-note" role="status" data-testid="audit-source-note">
            <ShieldCheck size={14} aria-hidden="true" />
            The server log is not reachable yet, so this shows the changes already
            recorded on this device.
          </p>
        )}

        {loading ? (
          <p className="audit-state" role="status">
            Loading audit entries…
          </p>
        ) : entries.length === 0 ? (
          <p className="audit-state" data-testid="audit-empty">
            {filtered
              ? 'No audit entries match this search.'
              : 'No ticket changes have been recorded yet.'}
          </p>
        ) : (
          <div className="gh-table-wrap">
            <table className="gh-table audit-table">
              <caption className="gh-sr-only">
                Ticket modifications, newest first
              </caption>
              <thead>
                <tr>
                  <th scope="col">Timestamp</th>
                  <th scope="col">Ticket</th>
                  <th scope="col">Action</th>
                  <th scope="col">Changed field</th>
                  <th scope="col">Before</th>
                  <th scope="col">After</th>
                  <th scope="col">By</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => {
                  const recordedAt = formatTimestamp(entry.occurredAt);

                  return (
                    <tr key={entry.id} data-testid="audit-entry">
                      <td className="audit-when" data-testid="audit-timestamp">
                        {recordedAt ? (
                          <time
                            dateTime={entry.occurredAt}
                            title={recordedAt.exact}
                          >
                            <span className="audit-when__date">
                              {recordedAt.date}
                            </span>
                            <span className="audit-when__time">
                              {recordedAt.time}
                            </span>
                          </time>
                        ) : (
                          <span className="audit-none" aria-label="No timestamp">
                            —
                          </span>
                        )}
                      </td>
                      <td className="gh-id">
                        {entry.ticketReference || '—'}
                        {entry.ticketTitle && (
                          <div className="gh-muted">{entry.ticketTitle}</div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`audit-action audit-action--${
                            auditActionMeta(entry.actionType).tone
                          }`}
                        >
                          {auditActionMeta(entry.actionType).label}
                        </span>
                      </td>
                      <td
                        className="audit-field"
                        data-testid="audit-changed-field"
                      >
                        {entry.changedField ? (
                          auditFieldLabel(entry.changedField)
                        ) : (
                          <span
                            className="audit-none"
                            aria-label="No field change"
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td
                        className="audit-value"
                        data-testid="audit-value-before"
                      >
                        {entry.previousValue ?? (
                          <span
                            className="audit-none"
                            aria-label="No previous value"
                          >
                            —
                          </span>
                        )}
                      </td>
                      <td
                        className="audit-value audit-value--after"
                        data-testid="audit-value-after"
                      >
                        {entry.newValue ?? (
                          <span className="audit-none" aria-label="No new value">
                            —
                          </span>
                        )}
                      </td>
                      <td>{entry.actor}</td>
                      <td className="gh-muted audit-summary">
                        <span>{entry.summary || '—'}</span>
                        <button
                          type="button"
                          className="audit-view-details"
                          data-testid="audit-view-details"
                          aria-label={`View details for ${entry.ticketReference || 'audit record'}`}
                          onClick={() => setSelectedEntry(entry)}
                        >
                          View details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <p className="audit-count" data-testid="audit-count">
          {entries.length} of {total} {total === 1 ? 'entry' : 'entries'}
        </p>
        {pageCount > 1 && (
          <nav className="audit-pagination" aria-label="Audit log pagination">
            <button
              type="button"
              className="gh-btn-outline"
              data-testid="audit-previous-page"
              disabled={loading || page <= 1}
              onClick={() => setPage((current) => Math.max(1, current - 1))}
            >
              Previous
            </button>
            <span data-testid="audit-page-status">
              Page {page} of {pageCount}
            </span>
            <button
              type="button"
              className="gh-btn-outline"
              data-testid="audit-next-page"
              disabled={loading || page >= pageCount}
              onClick={() =>
                setPage((current) => Math.min(pageCount, current + 1))
              }
            >
              Next
            </button>
          </nav>
        )}
      </div>
      <Modal
        open={selectedEntry !== null}
        onClose={() => setSelectedEntry(null)}
        title="Audit record details"
      >
        {selectedEntry && (
          <dl className="audit-detail-list" data-testid="audit-detail-view">
            <div>
              <dt>Record ID</dt>
              <dd>{selectedEntry.id}</dd>
            </div>
            <div>
              <dt>Source</dt>
              <dd>{selectedEntry.source === 'server' ? 'Server' : 'This device'}</dd>
            </div>
            <div>
              <dt>Timestamp</dt>
              <dd>
                {formatTimestamp(selectedEntry.occurredAt)?.exact ??
                  selectedEntry.occurredAt ??
                  '—'}
              </dd>
            </div>
            <div>
              <dt>Ticket</dt>
              <dd>{selectedEntry.ticketReference || '—'}</dd>
            </div>
            <div>
              <dt>Ticket title</dt>
              <dd>{selectedEntry.ticketTitle || '—'}</dd>
            </div>
            <div>
              <dt>Action</dt>
              <dd>
                {auditActionMeta(selectedEntry.actionType).label}
                <span className="audit-detail-secondary">
                  ({selectedEntry.actionType})
                </span>
              </dd>
            </div>
            <div>
              <dt>Actor</dt>
              <dd>{selectedEntry.actor || 'Unknown'}</dd>
            </div>
            <div>
              <dt>Changed field</dt>
              <dd>
                {selectedEntry.changedField
                  ? auditFieldLabel(selectedEntry.changedField)
                  : '—'}
              </dd>
            </div>
            <div>
              <dt>Previous value</dt>
              <dd>{selectedEntry.previousValue ?? '—'}</dd>
            </div>
            <div>
              <dt>New value</dt>
              <dd>{selectedEntry.newValue ?? '—'}</dd>
            </div>
            <div className="audit-detail-summary">
              <dt>Details</dt>
              <dd>{selectedEntry.summary || '—'}</dd>
            </div>
          </dl>
        )}
      </Modal>
    </DashboardLayout>
  );
};

export default AuditLog;
