import { useState } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { DateTimeAmPm } from '../../components/ReportForm/parts/DateTimeAmPm';
import { toApiError } from '../../api/client';
import type { IssueCapacity, IssueCondition, IssueRow, NewIssue } from '../../api/issuance';
import type { ResourceRow } from '../../api/resources';
import '../Bookings/Bookings.css';

interface Failure {
  message: string;
  capacity: IssueCapacity | null;
}

function failure(error: unknown, fields: string[]): Failure {
  const apiError = toApiError(error);
  for (const field of fields) {
    const messages = apiError.fields?.[field];
    if (Array.isArray(messages) && messages.length > 0) {
      return { message: messages.join(' '), capacity: null };
    }
  }
  const body = (error as { response?: { data?: { capacity?: IssueCapacity } } }).response?.data;
  return { message: apiError.message, capacity: body?.capacity ?? null };
}

// ------------------------------------------------------------------ record issue

interface IssueProps {
  /** The stock that is lent by the piece. */
  items: ResourceRow[];
  defaultDepartment?: string;
  onClose: () => void;
  onSave: (payload: NewIssue) => Promise<void>;
}

/**
 * Hand something over with no request behind it. Asking for more than is free is
 * refused and says how many are; a department head or administrator may go ahead
 * with a reason.
 */
export function RecordIssueDialog({ items, defaultDepartment = '', onClose, onSave }: IssueProps) {
  const [item, setItem] = useState(items.length === 1 ? String(items[0].id) : '');
  const [quantity, setQuantity] = useState('1');
  const [holder, setHolder] = useState('');
  const [department, setDepartment] = useState(defaultDepartment);
  const [due, setDue] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [capacity, setCapacity] = useState<IssueCapacity | null>(null);
  const [busy, setBusy] = useState(false);

  const chosen = items.find((row) => String(row.id) === item);

  const save = async () => {
    const count = Number(quantity);
    if (!chosen) return setError('Choose what is being issued.');
    if (!Number.isInteger(count) || count < 1) return setError('Enter how many are being issued.');
    if (!holder.trim()) return setError('Say who it is being issued to.');
    if (due && new Date(due) <= new Date()) return setError('Choose a due time that is still to come.');
    if (capacity?.can_override && !reason.trim()) return setError('Say why more than is free must be issued.');
    setBusy(true);
    setError('');
    try {
      await onSave({
        resource: chosen.id,
        quantity: count,
        holder_name: holder.trim(),
        holder_department: department.trim(),
        due_at: due ? new Date(due).toISOString() : null,
        notes: notes.trim(),
        ...(capacity?.can_override ? { override_reason: reason.trim() } : {}),
      });
    } catch (cause) {
      const problem = failure(cause, ['resource', 'quantity', 'holder_name', 'due_at']);
      setError(problem.message);
      setCapacity(problem.capacity);
      setBusy(false);
    }
  };

  const short = capacity !== null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Record issue"
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button
            type="submit"
            form="iss-new-form"
            className="bk-btn bk-btn--primary"
            disabled={busy || (short && !capacity.can_override)}
          >
            {busy ? 'Saving…' : short ? 'Issue over the stock' : 'Record issue'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <form
        id="iss-new-form"
        className="bk-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="bk-field">
          <span>Item</span>
          <select
            value={item}
            onChange={(event) => {
              setItem(event.target.value);
              setCapacity(null);
              setError('');
            }}
          >
            <option value="">Choose an item</option>
            {items.map((row) => (
              <option key={row.id} value={row.id}>
                {row.name} ({row.code}) · {row.available} available · {row.campus}
              </option>
            ))}
          </select>
        </label>
        <label className="bk-field">
          <span>Quantity</span>
          <input
            type="number"
            min={1}
            value={quantity}
            onChange={(event) => {
              setQuantity(event.target.value);
              setCapacity(null);
            }}
          />
        </label>
        <label className="bk-field">
          <span>Issued to</span>
          <input type="text" value={holder} maxLength={150} onChange={(event) => setHolder(event.target.value)} />
        </label>
        <label className="bk-field">
          <span>Their department (optional)</span>
          <input type="text" value={department} maxLength={150} onChange={(event) => setDepartment(event.target.value)} />
        </label>
        <div className="bk-field">
          <span>Due back (optional)</span>
          <DateTimeAmPm
            id="iss-due"
            groupLabel="Due back"
            value={due}
            onChange={(next) => {
              setDue(next);
              setCapacity(null);
            }}
            clearable
          />
        </div>
        <label className="bk-field">
          <span>Notes (optional)</span>
          <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>

        {short && (
          <div className="bk-clash" role="alert" data-testid="issue-short">
            <p>{error}</p>
            {capacity.can_override ? (
              <label className="bk-field">
                <span>Why more than is free must be issued</span>
                <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
            ) : (
              <p>Issue fewer, or ask a department head or administrator to approve it.</p>
            )}
          </div>
        )}
        {error && !short && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// ---------------------------------------------------------------- confirm return

const CHECKS = [
  'The quantity matches what was issued',
  'The item has been checked for damage',
  'Accessories and parts are all back',
  'The person returning it has been told it is booked in',
];

interface ReturnProps {
  row: IssueRow;
  onClose: () => void;
  onConfirm: (condition: IssueCondition, note: string) => Promise<void>;
}

/**
 * Take an item back. The four checks are done at the desk; a lost item cannot
 * be checked over, so it needs only the condition.
 */
export function ConfirmReturnDialog({ row, onClose, onConfirm }: ReturnProps) {
  const [ticked, setTicked] = useState<boolean[]>(CHECKS.map(() => false));
  const [condition, setCondition] = useState<IssueCondition | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const lost = condition === 'lost';
  const complete = ticked.every(Boolean);

  const save = async () => {
    if (!condition) return setError('Say what condition it came back in.');
    if (!lost && !complete) return setError('Tick every check before confirming the return.');
    if (condition !== 'good' && !note.trim()) return setError('Say what is wrong with it.');
    setBusy(true);
    setError('');
    try {
      await onConfirm(condition, note.trim());
    } catch (cause) {
      setError(failure(cause, ['condition', 'detail', 'summary']).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Confirm return · ${row.issue_code}`}
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="iss-return-form" className="bk-btn bk-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Confirm return'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <p className="bk-lead">
        {row.quantity} × {row.resource} from {row.holder || 'the holder'}.
      </p>
      <form
        id="iss-return-form"
        className="bk-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset className="op-checklist" disabled={lost}>
          <legend>Return checklist</legend>
          {CHECKS.map((text, index) => (
            <label key={text}>
              <input
                type="checkbox"
                checked={ticked[index]}
                onChange={(event) =>
                  setTicked((current) => current.map((value, at) => (at === index ? event.target.checked : value)))
                }
              />
              {text}
            </label>
          ))}
        </fieldset>
        <fieldset className="op-radios">
          <legend>Condition on return</legend>
          {(
            [
              ['good', 'Good'],
              ['damaged', 'Damaged'],
              ['lost', 'Lost'],
            ] as const
          ).map(([value, label]) => (
            <label key={value}>
              <input
                type="radio"
                name="condition"
                value={value}
                checked={condition === value}
                onChange={() => setCondition(value)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="bk-field">
          <span>{condition && condition !== 'good' ? 'What happened' : 'Notes (optional)'}</span>
          <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        {error && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}
