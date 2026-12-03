import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAssignees } from '../../api/workOrders';
import type { FormEvent } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import {
  ADJUST_LABELS,
  RESOURCE_TYPES,
  type AdjustKind,
  type NewResource,
  type ResourceEdit,
  type ResourceRow,
  type ResourceType,
} from '../../api/resources';

/** Backend field errors first, then the message of the failure. */
export function problemText(error: unknown, fields: string[] = []): string {
  const apiError = toApiError(error);
  for (const field of fields) {
    const messages = apiError.fields?.[field];
    if (Array.isArray(messages) && messages.length > 0) return messages.join(' ');
  }
  return apiError.message;
}

interface Option {
  value: string;
  label: string;
}

interface CustodianProps {
  department: number;
  campus: number;
  value: string;
  /** Kept in the list even if they no longer appear in it. */
  current?: { id: number; name: string } | null;
  onChange: (value: string) => void;
}

/** Who looks after a resource: anyone who works in its department and campus. */
function CustodianSelect({ department, campus, value, current, onChange }: CustodianProps) {
  const people = useQuery({
    queryKey: ['work-order-assignees', department, campus],
    queryFn: ({ signal }) => fetchAssignees(department, campus, signal),
    enabled: department > 0 && campus > 0,
  });
  const list = people.data ?? [];
  const missing = current && !list.some((person) => person.id === current.id);
  return (
    <label className="rr-field">
      <span>Custodian (optional)</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Nobody yet</option>
        {missing && <option value={current.id}>{current.name}</option>}
        {list.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </label>
  );
}

interface DialogShellProps {
  title: string;
  confirm: string;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSubmit: () => void;
  children: React.ReactNode;
  wide?: boolean;
}

function DialogShell({ title, confirm, busy, error, onClose, onSubmit, children, wide }: DialogShellProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onSubmit();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      panelClassName={`rr-dialog${wide ? ' rr-dialog--wide' : ''}`}
      footer={
        <div className="rr-dialog__footer">
          <button type="button" className="rr-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="rr-dialog-form" className="rr-btn rr-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : confirm}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <form id="rr-dialog-form" className="rr-form" onSubmit={submit} noValidate>
        {children}
        {error && (
          <p className="rr-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// --------------------------------------------------------------- add a resource

interface AddProps {
  departments: Option[];
  campuses: Option[];
  /** Pre-chosen and locked where the person can only act in one place. */
  fixedDepartment?: string;
  fixedCampus?: string;
  onClose: () => void;
  onSave: (payload: NewResource) => Promise<void>;
}

export function AddResourceDialog({
  departments,
  campuses,
  fixedDepartment,
  fixedCampus,
  onClose,
  onSave,
}: AddProps) {
  const [name, setName] = useState('');
  const [type, setType] = useState<ResourceType>('FURNITURE');
  const [department, setDepartment] = useState(fixedDepartment ?? '');
  const [campus, setCampus] = useState(fixedCampus ?? '');
  const [quantity, setQuantity] = useState('1');
  const [bookable, setBookable] = useState(false);
  const [location, setLocation] = useState('');
  const [custodian, setCustodian] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const units = Number(quantity);
    if (!name.trim()) return setError('Enter a name for this resource.');
    if (!department) return setError('Choose the department that owns it.');
    if (!campus) return setError('Choose the campus it is kept on.');
    if (!Number.isInteger(units) || units < 0) return setError('Enter how many units there are, 0 or more.');
    setBusy(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        resource_type: type,
        department: Number(department),
        campus: Number(campus),
        is_bookable: bookable,
        total_quantity: units,
        storage_location: location.trim(),
        notes: notes.trim(),
        ...(custodian ? { custodian: Number(custodian) } : {}),
      });
    } catch (cause) {
      setError(problemText(cause, ['name', 'department', 'campus', 'total_quantity', 'resource_type', 'custodian']));
      setBusy(false);
    }
  };

  return (
    <DialogShell title="Add resource" confirm="Add resource" busy={busy} error={error} onClose={onClose} onSubmit={save} wide>
      <p className="rr-lead">
        Register something the school shares: stock to borrow, a venue to book, or a team to schedule.
      </p>
      <div className="rr-form__grid">
        <label className="rr-field">
          <span>Name</span>
          <input type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={150} />
        </label>
        <label className="rr-field">
          <span>Type</span>
          <select value={type} onChange={(event) => setType(event.target.value as ResourceType)}>
            {RESOURCE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="rr-field">
          <span>Department</span>
          <select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            disabled={Boolean(fixedDepartment)}
          >
            <option value="">Choose a department</option>
            {departments.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="rr-field">
          <span>Campus</span>
          <select value={campus} onChange={(event) => setCampus(event.target.value)} disabled={Boolean(fixedCampus)}>
            <option value="">Choose a campus</option>
            {campuses.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="rr-field">
          <span>Units in stock</span>
          <input type="number" min={0} value={quantity} onChange={(event) => setQuantity(event.target.value)} />
        </label>
        <label className="rr-field">
          <span>Where it is kept</span>
          <input type="text" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={150} />
        </label>
        <CustodianSelect
          department={Number(department) || 0}
          campus={Number(campus) || 0}
          value={custodian}
          onChange={setCustodian}
        />
      </div>
      <label className="rr-check">
        <input type="checkbox" checked={bookable} onChange={(event) => setBookable(event.target.checked)} />
        <span>Booked for a time (a venue or a team) instead of borrowed by the piece</span>
      </label>
      <label className="rr-field">
        <span>Notes (optional)</span>
        <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
    </DialogShell>
  );
}

// -------------------------------------------------------------- edit the details

interface EditProps {
  resource: ResourceRow;
  onClose: () => void;
  onSave: (payload: ResourceEdit) => Promise<void>;
}

export function EditResourceDialog({ resource, onClose, onSave }: EditProps) {
  const [name, setName] = useState(resource.name);
  const [type, setType] = useState<ResourceType>(resource.resource_type);
  const [bookable, setBookable] = useState(resource.is_bookable);
  const [location, setLocation] = useState(resource.storage_location);
  const [numberPlate, setNumberPlate] = useState(resource.number_plate ?? '');
  const [serialNumber, setSerialNumber] = useState(resource.serial_number ?? '');
  const [notes, setNotes] = useState(resource.notes);
  const [custodian, setCustodian] = useState(resource.custodian_id ? String(resource.custodian_id) : '');
  const [before, setBefore] = useState(resource.buffer_before_minutes === null ? '' : String(resource.buffer_before_minutes));
  const [after, setAfter] = useState(resource.buffer_after_minutes === null ? '' : String(resource.buffer_after_minutes));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  /** Only a head or administrator may change setup time: they are the ones who may retire. */
  const mayChangeSetup = resource.can_retire;

  const save = async () => {
    if (!name.trim()) return setError('Enter a name for this resource.');
    const minutes = (text: string): number | null | 'bad' => {
      if (text.trim() === '') return null;
      const value = Number(text);
      return Number.isInteger(value) && value >= 0 && value <= 240 ? value : 'bad';
    };
    const setupBefore = minutes(before);
    const setupAfter = minutes(after);
    if (mayChangeSetup && bookable && (setupBefore === 'bad' || setupAfter === 'bad')) {
      return setError('Use a whole number of minutes from 0 to 240, or leave it empty.');
    }
    setBusy(true);
    setError('');
    try {
      await onSave({
        name: name.trim(),
        resource_type: type,
        is_bookable: bookable,
        storage_location: location.trim(),
        ...(type === 'VEHICLE' ? { number_plate: numberPlate.trim() } : {}),
        ...(['FURNITURE', 'IT_EQUIPMENT'].includes(type)
          ? { serial_number: serialNumber.trim() }
          : {}),
        notes: notes.trim(),
        custodian: custodian ? Number(custodian) : null,
        ...(mayChangeSetup && bookable
          ? {
              buffer_before_minutes: setupBefore === 'bad' ? null : setupBefore,
              buffer_after_minutes: setupAfter === 'bad' ? null : setupAfter,
            }
          : {}),
      });
    } catch (cause) {
      setError(problemText(cause, ['name', 'resource_type', 'custodian', 'number_plate', 'serial_number']));
      setBusy(false);
    }
  };

  return (
    <DialogShell title="Edit details" confirm="Save changes" busy={busy} error={error} onClose={onClose} onSubmit={save} wide>
      <p className="rr-lead">
        Counts change through &ldquo;Change the count&rdquo;, so every change keeps its reason.
      </p>
      <div className="rr-form__grid">
        <label className="rr-field">
          <span>Name</span>
          <input type="text" value={name} onChange={(event) => setName(event.target.value)} maxLength={150} />
        </label>
        <label className="rr-field">
          <span>Type</span>
          <select value={type} onChange={(event) => setType(event.target.value as ResourceType)}>
            {RESOURCE_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="rr-field">
          <span>Where it is kept</span>
          <input type="text" value={location} onChange={(event) => setLocation(event.target.value)} maxLength={150} />
        </label>
        {type === 'VEHICLE' && (
          <label className="rr-field">
            <span>Number plate</span>
            <input
              type="text"
              value={numberPlate}
              onChange={(event) => setNumberPlate(event.target.value)}
              maxLength={30}
            />
          </label>
        )}
        {['FURNITURE', 'IT_EQUIPMENT'].includes(type) && (
          <label className="rr-field">
            <span>Serial number</span>
            <input
              type="text"
              value={serialNumber}
              onChange={(event) => setSerialNumber(event.target.value)}
              maxLength={100}
            />
          </label>
        )}
        <CustodianSelect
          department={resource.department_id}
          campus={resource.campus_id}
          value={custodian}
          current={resource.custodian_id ? { id: resource.custodian_id, name: resource.custodian } : null}
          onChange={setCustodian}
        />
      </div>
      <label className="rr-check">
        <input type="checkbox" checked={bookable} onChange={(event) => setBookable(event.target.checked)} />
        <span>Booked for a time (a venue or a team) instead of borrowed by the piece</span>
      </label>
      {bookable && mayChangeSetup && (
        <div className="rr-form__grid">
          <label className="rr-field">
            <span>Setup before (minutes)</span>
            <input
              type="number"
              min={0}
              max={240}
              value={before}
              placeholder={`Department rule (${resource.effective_buffer_before})`}
              onChange={(event) => setBefore(event.target.value)}
            />
          </label>
          <label className="rr-field">
            <span>Setup after (minutes)</span>
            <input
              type="number"
              min={0}
              max={240}
              value={after}
              placeholder={`Department rule (${resource.effective_buffer_after})`}
              onChange={(event) => setAfter(event.target.value)}
            />
          </label>
        </div>
      )}
      <label className="rr-field">
        <span>Notes (optional)</span>
        <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
    </DialogShell>
  );
}

// ------------------------------------------------------------ change the count

interface AdjustProps {
  resource: ResourceRow;
  onClose: () => void;
  onSave: (payload: { kind: AdjustKind; quantity: number; reason: string }) => Promise<void>;
}

/** What each kind of change asks for, in words a person uses. */
const ADJUST_HELP: Record<AdjustKind, string> = {
  add: 'How many units were added?',
  remove: 'How many units are leaving the stock?',
  repair_started: 'How many units are going for repair?',
  repair_done: 'How many units are back from repair?',
  lost: 'How many units are lost?',
  disposed: 'How many broken units are being written off?',
  correct: 'What is the correct total now?',
};

/** What a good reason looks like, shown inside the box. */
const REASON_EXAMPLE: Record<AdjustKind, string> = {
  add: 'For example: new stock delivered by the supplier',
  remove: 'For example: transferred to another campus',
  repair_started: 'For example: screens cracked, sent to the workshop',
  repair_done: 'For example: repaired and tested',
  lost: 'For example: not returned after the trip',
  disposed: 'For example: beyond repair, disposed of',
  correct: 'For example: the stock check found a different number',
};

export function AdjustResourceDialog({ resource, onClose, onSave }: AdjustProps) {
  const kinds = resource.adjust_kinds.filter((kind) => kind !== 'add' && kind !== 'correct');
  const [kind, setKind] = useState<AdjustKind>(kinds[0]);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const units = Number(quantity);
    if (quantity.trim() === '' || !Number.isInteger(units) || units < 0) {
      return setError('Enter a whole number of units.');
    }
    if (kind !== 'correct' && units < 1) return setError('Enter how many units, at least 1.');
    if (!reason.trim()) {
      return setError(
        'Please enter a reason for this change. It is kept in the history so everyone can see why the count changed.'
      );
    }
    setBusy(true);
    setError('');
    try {
      await onSave({ kind, quantity: units, reason: reason.trim() });
    } catch (cause) {
      setError(problemText(cause, ['quantity', 'reason', 'kind']));
      setBusy(false);
    }
  };

  return (
    <DialogShell title="Change the count" confirm="Save the change" busy={busy} error={error} onClose={onClose} onSubmit={save}>
      <p className="rr-lead">
        {resource.name} · {resource.total} in stock, {resource.under_repair} under repair, {resource.available} available.
      </p>
      <label className="rr-field">
        <span>What happened</span>
        <select
          value={kind}
          onChange={(event) => {
            setKind(event.target.value as AdjustKind);
            setError('');
          }}
        >
          {kinds.map((item) => (
            <option key={item} value={item}>
              {ADJUST_LABELS[item]}
            </option>
          ))}
        </select>
      </label>
      <label className="rr-field">
        <span>{ADJUST_HELP[kind]}</span>
        <input
          type="number"
          min={0}
          value={quantity}
          aria-label="Number of units"
          onChange={(event) => setQuantity(event.target.value)}
        />
      </label>
      <label className="rr-field">
        <span>Reason</span>
        <textarea
          rows={3}
          value={reason}
          placeholder={REASON_EXAMPLE[kind]}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
    </DialogShell>
  );
}

// ---------------------------------------------------------- retire or restore

interface RetireProps {
  resource: ResourceRow;
  onClose: () => void;
  onSave: (payload: { action: 'retire' | 'restore'; reason: string }) => Promise<void>;
}

export function RetireResourceDialog({ resource, onClose, onSave }: RetireProps) {
  const retiring = resource.is_active;
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (retiring && !reason.trim()) return setError('Please enter a reason for retiring this resource. It is kept in its history.');
    setBusy(true);
    setError('');
    try {
      await onSave({ action: retiring ? 'retire' : 'restore', reason: reason.trim() });
    } catch (cause) {
      setError(problemText(cause, ['reason', 'action']));
      setBusy(false);
    }
  };

  return (
    <DialogShell
      title={retiring ? 'Retire this resource' : 'Restore this resource'}
      confirm={retiring ? 'Retire' : 'Restore'}
      busy={busy}
      error={error}
      onClose={onClose}
      onSubmit={save}
    >
      <p className="rr-lead">
        {retiring
          ? `${resource.name} will leave the register and cannot be requested. Its history stays.`
          : `${resource.name} will go back on the register.`}
      </p>
      {retiring && (
        <label className="rr-field">
          <span>Reason</span>
          <textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      )}
    </DialogShell>
  );
}
