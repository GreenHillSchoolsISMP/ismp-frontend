import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, ArrowLeft, Lock, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { DashboardLayout } from '../../components/DashboardLayout';
import { Modal } from '../../components/Modal';
import { fetchAuditLog } from '../../api/auditLog';
import { isRequestCancelled } from '../../api/client';
import {
  AUDIT_ACTIONS,
  auditActionMeta,
  auditRequestErrorMessage,
  auditFieldLabel,
  normalizeServerEntry,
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
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [actionType, setActionType] = useState<AuditActionType | 'all'>('all');
  const [actor, setActor] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [viewAll, setViewAll] = useState(false);
  const [selectedEntry, setSelectedEntry] = useState<AuditEntry | null>(null);
  const [detailEntry, setDetailEntry] = useState<AuditEntry | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  const query = useMemo(
    () => ({ search, actionType, actor, startDate, endDate, page, viewAll }),
    [search, actionType, actor, startDate, endDate, page, viewAll]
  );
  const {
    entries,
    actors,
    actions,
    loading,
    source,
    total,
    pageCount,
    error,
    filterOptionsError,
  } = useAuditLog(query);
  const filtered =
    search.trim() !== '' ||
    actionType !== 'all' ||
    actor !== '' ||
    startDate !== '' ||
    endDate !== '';

  useEffect(() => {
    if (!selectedEntry || selectedEntry.source !== 'server') {
      setDetailEntry(null);
      setDetailLoading(false);
      setDetailError('');
      return;
    }

    const controller = new AbortController();
    let active = true;
    const id = selectedEntry.id.replace(/^server-/, '');
    setDetailEntry(null);
    setDetailLoading(true);
    setDetailError('');
    fetchAuditLog(id, controller.signal)
      .then((record) => {
        if (active) {
          const details = normalizeServerEntry(record);
          setDetailEntry({
            ...details,
            changedField: details.changedField ?? selectedEntry.changedField,
            previousValue:
              details.previousValue ?? selectedEntry.previousValue,
            newValue: details.newValue ?? selectedEntry.newValue,
          });
        }
      })
      .catch((requestError: unknown) => {
        if (!active || isRequestCancelled(requestError, controller.signal)) {
          return;
        }
        setDetailError(auditRequestErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setDetailLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [selectedEntry?.id, selectedEntry?.source]);

  const displayedDetail = detailEntry ?? selectedEntry;

  return (
    <DashboardLayout
      title="Audit Log"
      note="Every ticket modification, newest first"
    >
      <div className="audit-back">
        <button
          type="button"
          className="gh-btn-outline"
          onClick={() => navigate('/admin')}
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to dashboard
        </button>
      </div>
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
              {actions?.filter(
                (option) =>
                  !ACTION_OPTIONS.includes(option.value as AuditActionType)
              ).map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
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
          <p className="audit-error" role="alert" data-testid="audit-source-note">
            <AlertCircle size={14} aria-hidden="true" />
            Unable to load the server audit log. {error} Showing changes
            recorded on this device instead.
          </p>
        )}
        {filterOptionsError && (
          <p className="audit-error" role="alert" data-testid="audit-filter-options-note">
            <AlertCircle size={14} aria-hidden="true" />
            Some server filter options could not be loaded. Available records
            are still shown; {filterOptionsError}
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
                        {entry.ticketReference ? (
                          <button
                            type="button"
                            className="audit-ticket-number"
                            onClick={() => {
                              const ticketNumber = entry.ticketReference!;
                              navigate(
                                /^INC-/i.test(ticketNumber)
                                  ? `/incidents/${encodeURIComponent(ticketNumber)}`
                                  : `/dashboard/tickets/${encodeURIComponent(ticketNumber)}`
                              );
                            }}
                          >
                            {entry.ticketReference}
                          </button>
                        ) : '—'}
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
                          {entry.actionType !== 'other'
                            ? auditActionMeta(entry.actionType).label
                            : actions?.find(
                            (option) =>
                              option.value.toLowerCase() ===
                              (entry.actionCode ?? entry.actionType).toLowerCase()
                          )?.label ?? auditActionMeta(entry.actionType).label}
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
        <div className="audit-view-all-row">
          <button
            type="button"
            className="gh-btn-outline"
            data-testid="audit-view-all"
            disabled={loading}
            onClick={() => {
              setPage(1);
              setViewAll((current) => !current);
            }}
          >
            {viewAll ? 'Show paginated' : 'View all'}
          </button>
        </div>
        {pageCount > 1 && !viewAll && (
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
        onClose={() => {
          setSelectedEntry(null);
          setDetailEntry(null);
          setDetailError('');
        }}
        title="Audit record details"
      >
        {selectedEntry && displayedDetail && (
          <>
            {detailLoading && (
              <p role="status" className="audit-state">Loading record details…</p>
            )}
            {detailError && (
              <p role="alert" className="audit-error" data-testid="audit-detail-error">
                {detailError} Showing the information available in the audit list.
              </p>
            )}
            <dl className="audit-detail-list" data-testid="audit-detail-view">
              <div>
                <dt>Record ID</dt>
                <dd>{displayedDetail.id}</dd>
              </div>
              <div>
                <dt>Source</dt>
                <dd>{displayedDetail.source === 'server' ? 'Server' : 'This device'}</dd>
              </div>
              <div>
                <dt>Timestamp</dt>
                <dd>
                  {formatTimestamp(displayedDetail.occurredAt)?.exact ??
                    displayedDetail.occurredAt ??
                    '—'}
                </dd>
              </div>
              <div>
                <dt>Ticket</dt>
                <dd>{displayedDetail.ticketReference || '—'}</dd>
              </div>
              <div>
                <dt>Ticket title</dt>
                <dd>{displayedDetail.ticketTitle || '—'}</dd>
              </div>
              <div>
                <dt>Action</dt>
                <dd>
                    {displayedDetail.actionType !== 'other'
                      ? auditActionMeta(displayedDetail.actionType).label
                      : actions?.find(
                      (option) =>
                        option.value.toLowerCase() ===
                        (displayedDetail.actionCode ?? displayedDetail.actionType).toLowerCase()
                  )?.label ?? auditActionMeta(displayedDetail.actionType).label}
                  <span className="audit-detail-secondary">
                    ({displayedDetail.actionCode ?? displayedDetail.actionType})
                  </span>
                </dd>
              </div>
              <div>
                <dt>Actor</dt>
                <dd>{displayedDetail.actor || 'Unknown'}</dd>
              </div>
              <div>
                <dt>Changed field</dt>
                <dd>
                  {displayedDetail.changedField
                    ? auditFieldLabel(displayedDetail.changedField)
                    : '—'}
                </dd>
              </div>
              <div>
                <dt>Previous value</dt>
                <dd>{displayedDetail.previousValue ?? '—'}</dd>
              </div>
              <div>
                <dt>New value</dt>
                <dd>{displayedDetail.newValue ?? '—'}</dd>
              </div>
              <div className="audit-detail-summary">
                <dt>Details</dt>
                <dd>{displayedDetail.summary || '—'}</dd>
              </div>
            </dl>
          </>
        )}
      </Modal>
    </DashboardLayout>
  );
};

export default AuditLog;
