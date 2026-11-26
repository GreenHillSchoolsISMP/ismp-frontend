import { useEffect, useState } from 'react';
import { UserRoundPlus } from 'lucide-react';
import { toApiError } from '../../api/client';
import {
  fetchEligibleTechniciansInfo,
  reassignTicket,
  type EligibleTechnicians,
} from '../../api/supervisorActions';

const REASSIGN_REASON = 'Assigned after the requester reopened the ticket';

interface ReopenedAssignControlsProps {
  ticketId: string;
  /** The viewer may take the ticket themselves (a supervisor, not a head). */
  canSelfAssign: boolean;
  onAssignToMe: () => void;
}

/** What a supervisor can do with a reopened ticket that nobody holds. */
export const ReopenedAssignControls = ({
  ticketId,
  canSelfAssign,
  onAssignToMe,
}: ReopenedAssignControlsProps) => {
  const [info, setInfo] = useState<EligibleTechnicians | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [selected, setSelected] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchEligibleTechniciansInfo(ticketId)
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [ticketId]);

  const assign = async () => {
    if (!selected || saving) return;
    setSaving(true);
    setError('');
    try {
      await reassignTicket(ticketId, Number(selected), REASSIGN_REASON);
      window.location.reload();
    } catch (failure) {
      setError(toApiError(failure).message);
      setSaving(false);
    }
  };

  const officers = info?.technicians ?? [];
  const nobodyElse = info !== null && officers.length === 0;

  return (
    <div
      data-testid={`reopened-assign-${ticketId}`}
      style={{ display: 'grid', gap: 10 }}
    >
      {info?.lastHandledBy && (
        <p className="co-hint">Last handled by {info.lastHandledBy}.</p>
      )}
      {canSelfAssign && (
        <button
          type="button"
          className="gh-btn-primary"
          data-testid={`take-${ticketId}`}
          onClick={onAssignToMe}
        >
          <UserRoundPlus size={14} aria-hidden="true" /> Take it myself
        </button>
      )}
      <label className="co-hint" htmlFor={`reopen-officer-${ticketId}`}>
        Or assign it to an officer
      </label>
      <select
        id={`reopen-officer-${ticketId}`}
        className="gh-select"
        value={selected}
        disabled={saving || info === null}
        onChange={(event) => setSelected(event.currentTarget.value)}
      >
        <option value="">
          {loadError
            ? 'Could not load officers'
            : info === null
              ? 'Loading officers…'
              : nobodyElse
                ? 'No other officer available'
                : 'Select an officer'}
        </option>
        {officers.map((officer) => (
          <option key={officer.technician_id} value={officer.technician_id}>
            {officer.name} ({officer.active_ticket_count} active)
          </option>
        ))}
      </select>
      <button
        type="button"
        className="gh-btn-outline"
        data-testid={`reopen-assign-${ticketId}`}
        disabled={!selected || saving}
        onClick={() => void assign()}
      >
        {saving ? 'Assigning…' : 'Assign to this officer'}
      </button>
      {nobodyElse && (
        <p className="co-hint">
          No other officer is available. You can take it yourself or escalate
          it to Tier 3.
        </p>
      )}
      {error && (
        <p className="td-note td-note--error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
};