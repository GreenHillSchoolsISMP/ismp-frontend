import React, { useMemo, useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Boxes, CalendarClock, Clock3, Download, Plus } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses } from '../../hooks/useCatalogue';
import { applyRequestLifecycle } from '../../api/officer';
import { confirmReturn, fetchIssuance, recordIssue, type IssueRow, type IssueStatus } from '../../api/issuance';
import { fetchResources } from '../../api/resources';
import { toApiError } from '../../api/client';
import { downloadText } from '../TeamWorkload/workloadFormat';
import { ConfirmReturnDialog, RecordIssueDialog } from './IssuanceDialogs';
import { STATUS_LABELS, STATUS_OPTIONS, buildIssuanceCsv, formatWhen } from './issuanceFormat';
import '../Bookings/Bookings.css';
import './Issuance.css';

/** How a return reads in the confirmation message. */
const RETURN_PHRASE: Record<'good' | 'damaged' | 'lost', string> = {
  good: 'back in good condition',
  damaged: 'back damaged',
  lost: 'recorded as lost',
};

/**
 * Issuance and returns: what is out on loan, to whom, and when it is due back.
 * A line from an approved request is handed over and taken back with that
 * request's own steps; a line recorded here is taken back here.
 */
export const IssuanceReturns: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useOptionalUser();
  const role = user?.profile.role ?? '';

  const [search, setSearch] = useState('');
  const [campus, setCampus] = useState('');
  const [status, setStatus] = useState<IssueStatus | ''>('');
  const [showReturned, setShowReturned] = useState(false);
  const [recording, setRecording] = useState(false);
  const [returning, setReturning] = useState<IssueRow | null>(null);
  const [notice, setNotice] = useTransientMessage();
  const [problem, setProblem] = useState('');
  const [working, setWorking] = useState<number | null>(null);

  const filters = useMemo(
    () => ({ search, campus, status, include_returned: showReturned }),
    [search, campus, status, showReturned]
  );
  const query = useQuery({
    queryKey: ['issuance', filters],
    queryFn: ({ signal }) => fetchIssuance(filters, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;
  const rows = data?.results ?? [];
  const summary = data?.summary;

  const { options: campusOptions } = useCampuses({ allowFallback: false });

  // The stock a person can hand over: what the register lends by the piece.
  const stock = useQuery({
    queryKey: ['resources', 'issuable'],
    queryFn: ({ signal }) => fetchResources({}, signal),
    enabled: recording,
  });
  const items = (stock.data?.results ?? []).filter((row) => !row.is_bookable && row.is_active);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['issuance'] });
    await queryClient.invalidateQueries({ queryKey: ['resources'] });
    await queryClient.invalidateQueries({ queryKey: ['officer-queue'] });
  };

  const handOver = async (row: IssueRow) => {
    setWorking(row.id);
    setProblem('');
    try {
      await applyRequestLifecycle(row.ticket_number, { action: 'provide' });
      await refresh();
      setNotice(`Handed over ${row.quantity} × ${row.resource} for ${row.ticket_number}.`);
    } catch (cause) {
      setProblem(toApiError(cause).message);
    } finally {
      setWorking(null);
    }
  };

  const takeBack = async (row: IssueRow, condition: 'good' | 'damaged' | 'lost', note: string) => {
    if (row.source === 'request') {
      await applyRequestLifecycle(row.ticket_number, {
        action: 'complete',
        condition,
        summary: note || `Returned in ${condition} condition.`,
      });
    } else {
      await confirmReturn(row.id, { condition, note });
    }
    await refresh();
    setReturning(null);
    setNotice(`Return confirmed for ${row.issue_code}: ${row.quantity} × ${row.resource} ${RETURN_PHRASE[condition]}.`);
  };

  const exportRegister = () => {
    downloadText(`issuance-${new Date().toISOString().slice(0, 10)}.csv`, buildIssuanceCsv(rows));
  };

  const action = (row: IssueRow) => {
    if (row.status === 'returned') return null;
    const waiting = row.source === 'request' && !row.request_ready;
    if (waiting) return <small>Accept {row.ticket_number} first</small>;
    if (row.status === 'reserved') {
      return row.source === 'request' ? (
        <button
          type="button"
          className="bk-btn"
          disabled={working === row.id}
          onClick={() => void handOver(row)}
          data-testid={`handover-${row.id}`}
        >
          {working === row.id ? 'Handing over…' : 'Hand over'}
        </button>
      ) : null;
    }
    return (
      <button type="button" className="bk-btn" onClick={() => setReturning(row)} data-testid={`return-${row.id}`}>
        Confirm return
      </button>
    );
  };

  return (
    <main className="admin-main-content admin-sla-page op-page">
      <PageBanner
        title="Issuance & returns"
        subtitle="Track what has been handed out, who holds it and when it is due back."
      />
      <PageBackButton onClick={() => navigate(dashboardPathForRole(role))} />

      <section aria-label="Summary">
        <StatGrid className="op-summary">
          <StatCard
          label="Items out"
          value={summary?.units_out ?? 0}
          subtitle={`${summary?.out ?? 0} ${summary?.out === 1 ? 'issue' : 'issues'} on loan`}
          icon={Boxes}
          tone="blue"
          testId="iss-stat-out"
        />
        <StatCard label="Due today" value={summary?.due_today ?? 0} subtitle="To come back by tonight" icon={CalendarClock} tone="amber" testId="iss-stat-today" />
        <StatCard label="Overdue" value={summary?.overdue ?? 0} subtitle="Past the day it was due" icon={AlertTriangle} tone="rose" testId="iss-stat-overdue" />
        <StatCard label="Reserved" value={summary?.reserved ?? 0} subtitle="Set aside, not yet handed over" icon={Clock3} tone="purple" testId="iss-stat-reserved" />
        </StatGrid>
      </section>

      <div className="op-filters">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search item, person or request"
          aria-label="Search issues"
        />
        <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
          <option value="">All campuses</option>
          {campusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <select value={status} onChange={(event) => setStatus(event.target.value as IssueStatus | '')} aria-label="Status">
          <option value="">All open issues</option>
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <label className="op-check">
          <input type="checkbox" checked={showReturned} onChange={(event) => setShowReturned(event.target.checked)} />
          Show returned
        </label>
        <span className="op-spacer" />
        <button type="button" className="bk-btn" onClick={exportRegister} disabled={rows.length === 0}>
          <Download size={15} aria-hidden="true" /> Export
        </button>
        {data?.scope.can_issue && (
          <button type="button" className="bk-btn bk-btn--primary" onClick={() => setRecording(true)}>
            <Plus size={15} aria-hidden="true" /> Record issue
          </button>
        )}
      </div>

      {notice && (
        <p className="bk-saved" role="status">
          {notice}
        </p>
      )}
      {problem && (
        <p className="bk-error" role="alert">
          {problem}
        </p>
      )}

      <section className="op-card" aria-label="Issue register">
        <h2>Issue register</h2>
        <p className="bk-muted">Newest first</p>
        {query.isLoading ? (
          <p className="bk-muted" role="status">
            Loading the register…
          </p>
        ) : query.isError && !data ? (
          <p className="bk-error" role="alert">
            We couldn&apos;t load the register.{' '}
            <button type="button" className="bk-link" onClick={() => query.refetch()}>
              Try again
            </button>
          </p>
        ) : rows.length === 0 ? (
          <p className="op-empty">Nothing is out on loan.</p>
        ) : (
          <div className="op-scroll">
            <table className="op-table">
              <thead>
                <tr>
                  <th>Issue</th>
                  <th>Item</th>
                  <th className="op-num">Qty</th>
                  <th>Issued to</th>
                  <th>Issued</th>
                  <th>Due back</th>
                  <th>Status</th>
                  <th>
                    <span className="bk-sr">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id} data-testid={`issue-${row.id}`}>
                    <td>
                      <strong>{row.issue_code}</strong>
                      {row.ticket_number && <small>{row.ticket_number}</small>}
                    </td>
                    <td>
                      {row.resource}
                      <small>
                        {row.code} · {row.campus}
                      </small>
                    </td>
                    <td className="op-num">{row.quantity}</td>
                    <td>
                      {row.holder || '—'}
                      {row.holder_department && <small>{row.holder_department}</small>}
                    </td>
                    <td>{formatWhen(row.issued_at ?? row.starts_at)}</td>
                    <td>{row.status === 'returned' ? `Back ${formatWhen(row.returned_at)}` : formatWhen(row.due_at)}</td>
                    <td>
                      <span className={`op-pill op-pill--${row.status}`}>{STATUS_LABELS[row.status]}</span>
                    </td>
                    <td>{action(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {recording && (
        <RecordIssueDialog
          items={items}
          onClose={() => setRecording(false)}
          onSave={async (payload) => {
            const made = await recordIssue(payload);
            await refresh();
            setRecording(false);
            setNotice(`Issued ${made.quantity} × ${made.resource} to ${made.holder}.`);
          }}
        />
      )}
      {returning && (
        <ConfirmReturnDialog
          row={returning}
          onClose={() => setReturning(null)}
          onConfirm={(condition, note) => takeBack(returning, condition, note)}
        />
      )}
    </main>
  );
};

export default IssuanceReturns;
