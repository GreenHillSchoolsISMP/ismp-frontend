import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check } from 'lucide-react';
import { Modal } from '../../components/Modal';
import type { ResourceOptionsDto } from '../../api/officer';
import type { OfficerQueueRow } from './officerQueue';
import { shortRange } from '../Bookings/calendarMath';

/** What the approval sends to the server about the stock. */
export interface StockChoice {
  resource?: number;
  quantity?: number;
  untracked?: boolean;
  override_reason?: string;
}

interface ApproveWithStockDialogProps {
  ticket: OfficerQueueRow;
  options: ResourceOptionsDto;
  busy: boolean;
  onClose: () => void;
  /** Resolves with a message to show, or null when the approval worked. */
  onApprove: (choice: StockChoice) => Promise<string | null>;
}

const NOT_TRACKED = '__not_tracked__';

const formatWhen = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : null;

/**
 * Approving something that is borrowed: which stock it comes from, how many,
 * and whether that much is free for the dates asked for. When it is not, the
 * approval is blocked, unless the person is allowed to approve more than is
 * free and gives a reason.
 */
export function ApproveWithStockDialog({ ticket, options, busy, onClose, onApprove }: ApproveWithStockDialogProps) {
  const [choice, setChoice] = useState(
    options.suggested_id ? String(options.suggested_id) : options.resources.length === 1 ? String(options.resources[0].id) : ''
  );
  const [quantity, setQuantity] = useState(options.quantity ? String(options.quantity) : '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  const tracked = choice !== '' && choice !== NOT_TRACKED;
  const resource = useMemo(
    () => options.resources.find((item) => String(item.id) === choice),
    [options.resources, choice]
  );
  const units = Number(quantity);
  const validUnits = Number.isInteger(units) && units >= 1;
  const venue = Boolean(resource?.is_bookable);
  // A venue is booked as one, so only whether it is free matters.
  const short = tracked && resource && (venue ? resource.free < 1 : validUnits && units > resource.free);
  const usable = resource ? resource.total - resource.under_repair : 0;

  const from = formatWhen(options.starts_at);
  const until = formatWhen(options.ends_at);
  const window = from && until ? `${from} to ${until}` : from ? `from ${from}` : until ? `until ${until}` : 'no dates given';

  const approve = async () => {
    if (choice === '') return setError('Choose where it comes from, or say it is not tracked in the register.');
    if (tracked) {
      if (!venue && !validUnits) return setError('Enter how many units to set aside, at least 1.');
      if (short && options.can_override && !reason.trim()) {
        return setError('Say why you are approving more than is free.');
      }
    }
    setError('');
    const message = await onApprove(
      tracked
        ? {
            resource: Number(choice),
            ...(venue ? {} : { quantity: units }),
            ...(short && options.can_override ? { override_reason: reason.trim() } : {}),
          }
        : { untracked: true }
    );
    if (message) setError(message);
  };

  const blocked = Boolean(short && !options.can_override);

  // Opened above the whole page, not inside the card that holds the button.
  return createPortal(
    <Modal
      open
      onClose={onClose}
      title="Approve this request"
      panelClassName="co-act-dialog co-act-dialog--stock"
      footer={
        <div className="co-act-dialog__footer">
          <button type="button" className="gh-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="button"
            className="co-act co-act--approve"
            onClick={approve}
            disabled={busy || blocked}
            data-testid="stock-approve"
          >
            <Check size={14} aria-hidden="true" />
            {busy ? 'Saving…' : short ? 'Approve over capacity' : 'Approve'}
          </button>
        </div>
      }
    >
      <p className="co-act-dialog__lead">
        {options.booking
          ? `${ticket.id} asks for a booking (${window}).`
          : `${ticket.id} asks for ${options.quantity ?? 'some'} ${options.quantity === 1 ? 'unit' : 'units'} (${window}).`}
      </p>

      <label className="co-act-dialog__field" htmlFor="stock-resource">
        Where it comes from
        <select
          id="stock-resource"
          value={choice}
          onChange={(event) => {
            setChoice(event.currentTarget.value);
            setError('');
          }}
        >
          <option value="">Choose…</option>
          {options.resources.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} ({item.code}) · {item.is_bookable ? (item.free > 0 ? 'free' : 'booked') : `${item.free} free`}
            </option>
          ))}
          <option value={NOT_TRACKED}>Not tracked in the register</option>
        </select>
      </label>

      {tracked && (
        <>
          {!venue && (
          <label className="co-act-dialog__field" htmlFor="stock-quantity">
            How many to set aside
            <input
              id="stock-quantity"
              type="number"
              min={1}
              value={quantity}
              onChange={(event) => {
                setQuantity(event.currentTarget.value);
                setError('');
              }}
            />
          </label>
          )}
          {resource && (
            <p className={`co-stock-line${short ? ' is-short' : ' is-ok'}`} data-testid="stock-line" role="status">
              {venue
                ? short
                  ? `${resource.name} is already booked at those times${
                      resource.clashes && resource.clashes.length > 0
                        ? `: ${resource.clashes
                            .map((clash) => `${clash.title || 'a booking'} (${shortRange(clash.starts_at, clash.ends_at)})`)
                            .join(', ')}`
                        : ''
                    }.`
                  : `${resource.name} is free at those times.`
                : short
                  ? `Only ${resource.free} of ${usable} ${resource.name} are free for those dates, and ${units} are asked for.`
                  : `${resource.free} of ${usable} ${resource.name} are free for those dates.`}
            </p>
          )}
          {venue && resource?.waiting && resource.waiting.length > 0 && (
            <div className="co-stock-waiting" data-testid="stock-waiting">
              <p>Also waiting for {resource.name} around those times:</p>
              <ul>
                {resource.waiting.map((other) => (
                  <li key={other.ticket_number}>
                    <strong>{other.ticket_number}</strong> · {other.title || 'a request'}
                    {other.starts_at && ` (${shortRange(other.starts_at, other.ends_at)})`}
                  </li>
                ))}
              </ul>
              <p>Whoever is approved first gets it. Decline the others and say why, so they can choose another time.</p>
            </div>
          )}
          {short && options.can_override && (
            <label className="co-act-dialog__field" htmlFor="stock-override">
              {venue ? 'Why approve over the clash' : 'Why approve more than is free'}
              <textarea
                id="stock-override"
                rows={3}
                value={reason}
                onChange={(event) => {
                  setReason(event.currentTarget.value);
                  setError('');
                }}
              />
            </label>
          )}
          {blocked && (
            <p className="co-error" data-testid="stock-blocked">
              {venue
                ? 'This cannot be approved at that time. Ask a department head or administrator to approve it over the clash, or decline the request.'
                : 'This cannot be approved as asked. Lower the number, or ask a department head or administrator to approve more than is free.'}
            </p>
          )}
        </>
      )}

      {choice === NOT_TRACKED && (
        <p className="co-act-dialog__lead">
          Nothing will be set aside in the register, so it will not stop the same units being promised twice.
        </p>
      )}

      {error && (
        <p className="co-error" role="alert">
          {error}
        </p>
      )}
    </Modal>,
    document.body
  );
}
