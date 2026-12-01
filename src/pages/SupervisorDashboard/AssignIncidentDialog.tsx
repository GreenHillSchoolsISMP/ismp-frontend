import { useEffect, useState } from 'react';
import type { OfficerQueueQuery } from '../../api/officer';
import { toApiError } from '../../api/client';
import {
  fetchEligibleTechniciansInfo,
  reassignTicket,
  type EligibleTechnician,
} from '../../api/supervisorActions';
import type { Incident } from '../../types';
import { toSupervisorIncident } from './supervisorTickets';
import { useQueueList } from './useQueueList';

/** Kept as one value so the reason on the server's record is always the same. */
export const ASSIGN_REASON = 'Assigned from the unassigned queue';

const PAGE_SIZE = 10;
const UNASSIGNED_QUERY: OfficerQueueQuery = {
  kind: 'incident',
  assigned: 'unassigned',
  ordering: 'priority',
  page: 1,
  pageSize: PAGE_SIZE,
};

type Tone = 'success' | 'error' | 'warning' | 'info';

interface AssignIncidentDialogProps {
  onClose: () => void;
  /** Called after the server accepted an assignment. */
  onAssigned: (incidentId: string, technicianId: number, technicianName: string) => void;
  pushToast: (message: string, tone?: Tone) => void;
}

const UnassignedRow = ({
  incident,
  onAssigned,
  pushToast,
}: {
  incident: Incident;
  onAssigned: AssignIncidentDialogProps['onAssigned'];
  pushToast: AssignIncidentDialogProps['pushToast'];
}) => {
  const [technicians, setTechnicians] = useState<EligibleTechnician[] | null>(null);
  const [reopened, setReopened] = useState(false);
  const [lastHandledBy, setLastHandledBy] = useState('');
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
      fetchEligibleTechniciansInfo(incident.id)
      .then((info) => {
        if (cancelled) return;
        setTechnicians(info.technicians);
        setReopened(info.reopened);
        setLastHandledBy(info.lastHandledBy);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [incident.id]);

  const assign = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      const result = await reassignTicket(incident.id, Number(selected), ASSIGN_REASON);
      onAssigned(incident.id, Number(selected), result.assigned_to_name);
    } catch (error) {
      pushToast(toApiError(error).message, 'error');
      setSaving(false);
    }
  };

  return (
    <li data-testid={`unassigned-incident-${incident.id}`}>
      <div className="gh-assign-incident">
        <strong>{incident.id} · {incident.title}</strong>
        <span>
          {incident.department} · {incident.priority} priority
          {reopened
            ? ` · Reopened${lastHandledBy ? `, last handled by ${lastHandledBy}` : ''}`
            : ''}
        </span>
      </div>
      <div className="gh-assign-controls">
        <label className="gh-sr-only" htmlFor={`assign-tech-${incident.id}`}>
          Technician for {incident.id}
        </label>
        <select
          id={`assign-tech-${incident.id}`}
          className="gh-select"
          value={selected}
          disabled={saving || technicians === null}
          onChange={(event) => setSelected(event.currentTarget.value)}
        >
          <option value="">
            {loadError
              ? 'Could not load technicians'
              : technicians === null
                ? 'Loading technicians…'
                : technicians.length === 0
                  ? 'No technician available'
                  : 'Select a technician'}
          </option>
          {(technicians ?? []).map((technician) => (
            <option key={technician.technician_id} value={technician.technician_id}>
              {technician.name} ({technician.active_ticket_count} active)
            </option>
          ))}
        </select>
        <button
          type="button"
          className="gh-btn-primary"
          data-testid={`assign-incident-${incident.id}`}
          disabled={!selected || saving}
          onClick={() => void assign()}
        >
          {saving ? 'Assigning…' : 'Assign'}
        </button>
      </div>
        {reopened && technicians !== null && technicians.length === 0 && (
        <p className="gh-muted">
          No other officer is available. You can take it yourself or escalate it to Tier 3.
        </p>
      )}
    </li>
  );
};

export const AssignIncidentDialog = ({
  onClose,
  onAssigned,
  pushToast,
}: AssignIncidentDialogProps) => {
  // The dialog only exists while it is open, so this fetches when it opens.
  const { items, total, loading, error, reload } = useQueueList(
    UNASSIGNED_QUERY,
    toSupervisorIncident
  );
  const [assignedIds, setAssignedIds] = useState<string[]>([]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  // Only rows nobody holds, whatever the server sent.
  const rows = (items ?? []).filter(
    (incident) => !incident.assigneeId && !assignedIds.includes(incident.id)
  );

  return (
    <div className="gh-modal-overlay" data-testid="assign-dialog" onClick={onClose}>
      <section
        className="gh-modal gh-assign-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="gh-modal-head">
          <div>
            <span className="gh-modal-eyebrow">Incident queue</span>
            <h3 id="assign-dialog-title">Assign an unassigned incident</h3>
          </div>
          <button
            type="button"
            className="gh-modal-close"
            aria-label="Close assign dialog"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {loading && !items && (
          <p className="gh-muted" role="status">Loading unassigned incidents…</p>
        )}
        {error && (
          <p className="gh-empty" role="alert">
            Could not load unassigned incidents: {error}{' '}
            <button type="button" className="gh-btn-outline" onClick={reload}>
              Retry
            </button>
          </p>
        )}
        {!error && items && rows.length === 0 && (
          <p className="gh-empty">There are no unassigned incidents right now.</p>
        )}
        {rows.length > 0 && (
          <>
            <ul className="gh-assign-list">
              {rows.map((incident) => (
                <UnassignedRow
                  key={incident.id}
                  incident={incident}
                  pushToast={pushToast}
                  onAssigned={(id, technicianId, name) => {
                    setAssignedIds((prev) => [...prev, id]);
                    onAssigned(id, technicianId, name);
                  }}
                />
              ))}
            </ul>
            {total > PAGE_SIZE && (
              <p className="gh-muted">
                Showing the first {PAGE_SIZE} of {total}. Assign these, then reopen for more.
              </p>
            )}
          </>
        )}
      </section>
    </div>
  );
};