import type { TicketMovement } from '../utils/ticketMovements';

export const MOVEMENT_LABEL: Record<TicketMovement['kind'], string> = {
  transfer: 'Transferred',
  reassign: 'Reassigned',
};

/**
 * Movement history for one ticket, newest first. Reassignment reasons are left
 * out because they already appear in the ticket's comments.
 */
export const TicketMovementList = ({ movements }: { movements: TicketMovement[] }) => (
  <section className="gh-action-history" aria-label="Transfer and reassignment history">
    <h4>Transfers and reassignments</h4>
    {movements.length === 0 ? (
      <p>This ticket has not been moved.</p>
    ) : (
      <ul data-testid="movement-history">
        {[...movements].reverse().map((entry) => (
          <li key={entry.id}>
            <strong>{MOVEMENT_LABEL[entry.kind]} · {entry.from} → {entry.to}</strong>
            {entry.kind === 'transfer' && entry.reason && <p>Reason: {entry.reason}</p>}
            <time dateTime={entry.movedAt}>
              {entry.movedBy} · {new Date(entry.movedAt).toLocaleString()}
            </time>
          </li>
        ))}
      </ul>
    )}
  </section>
);

/** Banner naming where the ticket came from and where it went, if transferred. */
export const TransferNotice = ({ movements }: { movements: TicketMovement[] }) => {
  const latest = [...movements].reverse().find((entry) => entry.kind === 'transfer');
  if (!latest) return null;

  return (
    <div className="gh-transfer-notice" role="status" data-testid="transfer-notice">
      <span className="gh-modal-eyebrow">Transferred</span>
      <p>
        <strong>From</strong> {latest.from} <strong>to</strong> {latest.to}
      </p>
      {latest.reason && <p>Reason: {latest.reason}</p>}
      <time dateTime={latest.movedAt}>
        {latest.movedBy} · {new Date(latest.movedAt).toLocaleString()}
      </time>
    </div>
  );
};
