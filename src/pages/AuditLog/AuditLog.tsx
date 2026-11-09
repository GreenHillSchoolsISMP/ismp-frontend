import React, { useMemo, useState } from 'react';
import { Lock, Search, ShieldCheck } from 'lucide-react';
import { DashboardLayout } from '../../components/DashboardLayout';
import {
  AUDIT_ACTIONS,
  auditActionMeta,
  auditFieldLabel,
  useAuditLog,
  type AuditActionType,
} from '../../utils/auditLog';
import './AuditLog.css';

const ACTION_OPTIONS = Object.keys(AUDIT_ACTIONS) as AuditActionType[];

const WHEN_FORMAT = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatWhen(timestamp: string): string {
  const parsed = Date.parse(timestamp);
  return Number.isNaN(parsed) ? '—' : WHEN_FORMAT.format(new Date(parsed));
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

  const query = useMemo(() => ({ search, actionType }), [search, actionType]);
  const { entries, loading, source, total, truncated } = useAuditLog(query);

  const filtered = search.trim() !== '' || actionType !== 'all';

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
                  <th scope="col">When</th>
                  <th scope="col">Ticket</th>
                  <th scope="col">Action</th>
                  <th scope="col">Changed field</th>
                  <th scope="col">By</th>
                  <th scope="col">Details</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id} data-testid="audit-entry">
                    <td className="audit-when">{formatWhen(entry.occurredAt)}</td>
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
                    <td className="audit-field" data-testid="audit-changed-field">
                      {entry.changedField ? (
                        <div className="audit-field-change">
                          <span className="audit-field-name">
                            {auditFieldLabel(entry.changedField)}
                          </span>
                          {(entry.previousValue || entry.newValue) && (
                            <span className="audit-field-values">
                              {entry.previousValue && (
                                <span className="audit-field-old">
                                  {entry.previousValue}
                                </span>
                              )}
                              <span className="audit-field-arrow" aria-hidden="true">
                                →
                              </span>
                              <span className="audit-field-new">
                                {entry.newValue ?? '—'}
                              </span>
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="audit-field-none" aria-label="No field change">
                          —
                        </span>
                      )}
                    </td>
                    <td>{entry.actor}</td>
                    <td className="gh-muted audit-summary">
                      {entry.summary || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <p className="audit-count" data-testid="audit-count">
          {entries.length} of {total} {total === 1 ? 'entry' : 'entries'}
          {truncated && ' · most recent shown'}
        </p>
      </div>
    </DashboardLayout>
  );
};

export default AuditLog;
