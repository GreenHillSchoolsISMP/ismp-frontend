import React, { useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Check, Pencil, SlidersHorizontal } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { StatCard } from '../../components/StatCard/StatCard';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import {
  adjustResource,
  fetchResource,
  retireResource,
  updateResource,
  type ResourceDetail as ResourceDetailDto,
} from '../../api/resources';
import {
  AdjustResourceDialog,
  EditResourceDialog,
  RetireResourceDialog,
} from './ResourceDialogs';
import { barTone, formatWhen, resourceStatus, utilisationText } from './resourceFormat';
import './ResourceRegister.css';

type Open = 'edit' | 'adjust' | 'retire' | null;

/**
 * One resource: its numbers, its details, and the history of every change.
 * What can be done here follows the flags the server sent for this person.
 */
export const ResourceDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState<Open>(null);
  const [notice, setNotice] = useTransientMessage();

  const query = useQuery({
    queryKey: ['resource', id],
    queryFn: ({ signal }) => fetchResource(id as string, signal),
    enabled: Boolean(id),
  });
  const resource = query.data;

  const refresh = async (message: string) => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['resource', id] }),
      queryClient.invalidateQueries({ queryKey: ['resources'] }),
    ]);
    setOpen(null);
    setNotice(message);
  };

  const back = () => navigate('/resources');

  if (query.isLoading) {
    return (
      <main className="admin-main-content admin-sla-page rr-page">
        <PageBanner title="Resource" subtitle="Loading…" />
        <p className="rr-muted" role="status">
          Loading this resource…
        </p>
      </main>
    );
  }

  if (query.isError || !resource) {
    return (
      <main className="admin-main-content admin-sla-page rr-page">
        <PageBanner title="Resource" subtitle="This resource is not available." />
        <PageBackButton onClick={back} />
        <p className="rr-error" role="alert">
          This resource isn&apos;t in your register, or it couldn&apos;t be loaded.
        </p>
      </main>
    );
  }

  const status = resourceStatus(resource);
  const detail: ResourceDetailDto = resource;

  return (
    <main className="admin-main-content admin-sla-page rr-page">
      <PageBanner
        title={detail.name}
        subtitle={`${detail.code} · ${detail.type_label} · ${detail.department} · ${detail.campus}`}
      />
      <PageBackButton onClick={back} label="Back to the register" />

      <div className="rr-actions">
        <span className={`rr-pill rr-pill--${status.tone}`}>{status.label}</span>
        {detail.can_edit && (
          <button type="button" className="rr-btn" onClick={() => setOpen('edit')}>
            <Pencil size={15} aria-hidden="true" /> Edit details
          </button>
        )}
        {detail.adjust_kinds.some((kind) => kind !== 'add' && kind !== 'correct') && detail.is_active && (
          <button type="button" className="rr-btn rr-btn--primary" onClick={() => setOpen('adjust')}>
            <SlidersHorizontal size={15} aria-hidden="true" /> Change the count
          </button>
        )}
        {detail.can_retire && (
          <button type="button" className="rr-btn" onClick={() => setOpen('retire')}>
            {detail.is_active ? (
              <>
                <Archive size={15} aria-hidden="true" /> Retire
              </>
            ) : (
              <>
                <ArchiveRestore size={15} aria-hidden="true" /> Restore
              </>
            )}
          </button>
        )}
      </div>

      {notice && (
        <p className="rr-notice" role="status">
          <Check size={15} aria-hidden="true" /> {notice}
        </p>
      )}

      {!detail.is_active && (
        <p className="rr-retired" data-testid="retired-note">
          Retired{detail.retired_at ? ` on ${formatWhen(detail.retired_at)}` : ''}. {detail.retired_reason}
        </p>
      )}

      <section aria-label="Numbers">
        <StatGrid className="rr-summary">
          <StatCard label="Total" value={detail.total} subtitle="Units registered" icon={SlidersHorizontal} tone="purple" testId="rd-total" />
        <StatCard label="Allocated" value={detail.allocated} subtitle="Out on loan or in use" icon={SlidersHorizontal} tone="amber" testId="rd-allocated" />
        <StatCard label="Available" value={detail.available} subtitle={`Net ${detail.net_available} after pending`} icon={Check} tone="green" testId="rd-available" />
        <StatCard label="Under repair" value={detail.under_repair} subtitle="Out of use" icon={Pencil} tone="rose" testId="rd-repair" />
        </StatGrid>
      </section>

      <div className={`rr-bar rr-bar--${barTone(detail)} rr-bar--wide`} role="img" aria-label={`${detail.utilisation_percent}% utilised`}>
        <i style={{ width: `${Math.min(100, detail.utilisation_percent)}%` }} />
      </div>
      <p className="rr-hint">{utilisationText(detail)}</p>

      <section className="rr-panel" aria-label="Details">
        <h2>Details</h2>
        <dl className="rr-facts">
          <div>
            <dt>Department</dt>
            <dd>{detail.department}</dd>
          </div>
          <div>
            <dt>Campus</dt>
            <dd>{detail.campus}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{detail.type_label}</dd>
          </div>
          <div>
            <dt>How it is used</dt>
            <dd>{detail.is_bookable ? 'Booked for a time' : 'Borrowed by the piece'}</dd>
          </div>
          {detail.is_bookable && (
            <div>
              <dt>Setup time kept clear</dt>
              <dd data-testid="setup-time">
                {detail.effective_buffer_before} min before, {detail.effective_buffer_after} min after
                {detail.buffer_before_minutes === null && detail.buffer_after_minutes === null
                  ? ' (department rule)'
                  : ''}
              </dd>
            </div>
          )}
          <div>
            <dt>Kept at</dt>
            <dd>{detail.storage_location || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Custodian</dt>
            <dd>{detail.custodian || 'Not assigned'}</dd>
          </div>
          <div className="rr-facts__wide">
            <dt>Notes</dt>
            <dd>{detail.notes || 'None'}</dd>
          </div>
        </dl>
      </section>

      <section className="rr-panel" aria-label="Loans and reservations">
        <h2>Loans and reservations</h2>
        {detail.allocations.length === 0 ? (
          <p className="rr-muted">Nothing has been reserved or lent out yet.</p>
        ) : (
          <div className="rr-table-wrap">
            <table className="rr-table">
              <thead>
                <tr>
                  <th scope="col">Request</th>
                  <th scope="col" className="is-num">Units</th>
                  <th scope="col">State</th>
                  <th scope="col">From</th>
                  <th scope="col">Until</th>
                  <th scope="col">Notes</th>
                </tr>
              </thead>
              <tbody>
                {detail.allocations.map((loan) => (
                  <tr key={loan.id} data-testid={`loan-${loan.id}`}>
                    <th scope="row">
                      <Link to={`/officer/tickets/${encodeURIComponent(loan.ticket_number)}`}>{loan.ticket_number}</Link>
                      <small className="rr-sub">{loan.title}</small>
                    </th>
                    <td className="is-num">{loan.quantity}</td>
                    <td>
                      <span className={`rr-loan rr-loan--${loan.status.toLowerCase()}`}>{loan.status_label}</span>
                    </td>
                    <td>{formatWhen(loan.starts_at)}</td>
                    <td>{loan.ends_at ? formatWhen(loan.ends_at) : 'Open-ended'}</td>
                    <td>
                      {loan.condition_label && <span>Came back: {loan.condition_label}. </span>}
                      {loan.over_capacity && (
                        <span className="rr-over">
                          Approved over capacity by {loan.override_by || 'a manager'}: {loan.override_reason}
                        </span>
                      )}
                      {!loan.condition_label && !loan.over_capacity && '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rr-panel" aria-label="History">
        <h2>History</h2>
        {detail.history.length === 0 ? (
          <p className="rr-muted">Nothing has been recorded yet.</p>
        ) : (
          <div className="rr-table-wrap">
            <table className="rr-table">
              <thead>
                <tr>
                  <th scope="col">When</th>
                  <th scope="col">What</th>
                  <th scope="col" className="is-num">Units</th>
                  <th scope="col" className="is-num">Total after</th>
                  <th scope="col">By</th>
                  <th scope="col">Reason</th>
                </tr>
              </thead>
              <tbody>
                {detail.history.map((entry) => (
                  <tr key={entry.id} data-testid={`history-${entry.id}`}>
                    <td>{formatWhen(entry.created_at)}</td>
                    <th scope="row">{entry.label}</th>
                    <td className="is-num">{entry.quantity || '—'}</td>
                    <td className="is-num">{entry.total_after}</td>
                    <td>{entry.actor}</td>
                    <td>{entry.reason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {open === 'edit' && (
        <EditResourceDialog
          resource={detail}
          onClose={() => setOpen(null)}
          onSave={async (payload) => {
            await updateResource(detail.id, payload);
            await refresh('Details saved.');
          }}
        />
      )}
      {open === 'adjust' && (
        <AdjustResourceDialog
          resource={detail}
          onClose={() => setOpen(null)}
          onSave={async (payload) => {
            await adjustResource(detail.id, payload);
            await refresh('Count updated. The reason is saved in the history.');
          }}
        />
      )}
      {open === 'retire' && (
        <RetireResourceDialog
          resource={detail}
          onClose={() => setOpen(null)}
          onSave={async (payload) => {
            await retireResource(detail.id, payload);
            await refresh(payload.action === 'retire' ? 'The resource was retired.' : 'The resource is back on the register.');
          }}
        />
      )}
    </main>
  );
};

export default ResourceDetail;
