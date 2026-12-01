import { useState } from 'react';
import { Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import {
  PRIORITIES,
  fetchAssignees,
  type NewWorkOrder,
  type WorkOrder,
  type WorkOrderPriority,
} from '../../api/workOrders';
import '../Bookings/Bookings.css';

const today = () => {
  const date = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

function message(error: unknown, fields: string[]): string {
  const apiError = toApiError(error);
  for (const field of fields) {
    const found = apiError.fields?.[field];
    if (Array.isArray(found) && found.length > 0) return found.join(' ');
  }
  return apiError.message;
}

export const OTHER = 'other';

interface PickerProps {
  department: number;
  campus: number;
  person: string;
  name: string;
  onPerson: (value: string) => void;
  onName: (value: string) => void;
}

/** Choose who does the work: someone from the department, or a name typed in. */
export function AssigneePicker({ department, campus, person, name, onPerson, onName }: PickerProps) {
  const people = useQuery({
    queryKey: ['work-order-assignees', department, campus],
    queryFn: ({ signal }) => fetchAssignees(department, campus, signal),
    enabled: department > 0 && campus > 0,
  });
  return (
    <>
      <label className="bk-field">
        <span>Assign to</span>
        <select value={person} onChange={(event) => onPerson(event.target.value)}>
          <option value="">Not assigned yet</option>
          {(people.data ?? []).map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
          <option value={OTHER}>Someone else (type a name)</option>
        </select>
      </label>
      {person === OTHER && (
        <label className="bk-field bk-span2">
          <span>Their name</span>
          <input type="text" value={name} maxLength={150} onChange={(event) => onName(event.target.value)} />
        </label>
      )}
    </>
  );
}

const assigneeFields = (person: string, name: string) =>
  person === OTHER
    ? { assignee_name: name.trim() }
    : person
      ? { assigned_to: Number(person) }
      : {};

// -------------------------------------------------------------------- new order

interface NewProps {
  departments: { value: string; label: string }[];
  campuses: { value: string; label: string }[];
  defaultDepartment?: string;
  defaultCampus?: string;
  /** Raised from a ticket: what to start the form with, and which ticket it is for. */
  from?: { title: string; location: string; ticket_number: string };
  onClose: () => void;
  onSave: (payload: NewWorkOrder) => Promise<void>;
}

export function NewWorkOrderDialog({
  departments,
  campuses,
  defaultDepartment = '',
  defaultCampus = '',
  from,
  onClose,
  onSave,
}: NewProps) {
  const [title, setTitle] = useState(from?.title ?? '');
  const [description, setDescription] = useState('');
  const [department, setDepartment] = useState(defaultDepartment || (departments.length === 1 ? departments[0].value : ''));
  const [campus, setCampus] = useState(defaultCampus);
  const [location, setLocation] = useState(from?.location ?? '');
  const [priority, setPriority] = useState<WorkOrderPriority>('NORMAL');
  const [due, setDue] = useState('');
  const [ticket, setTicket] = useState(from?.ticket_number ?? '');
  const [person, setPerson] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return setError('Say what the work is.');
    if (!department) return setError('Choose the department.');
    if (!campus) return setError('Choose the campus.');
    if (person === OTHER && !name.trim()) return setError('Type the name of who will do it.');
    setBusy(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        department: Number(department),
        campus: Number(campus),
        location: location.trim(),
        priority,
        due_date: due || null,
        ticket_number: ticket.trim(),
        ...assigneeFields(person, name),
      });
    } catch (cause) {
      setError(message(cause, ['title', 'department', 'campus', 'due_date', 'assigned_to', 'ticket_number', 'detail']));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="New work order"
      panelClassName="bk-dialog bk-dialog--wide"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="wo-new-form" className="bk-btn bk-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Create work order'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <p className="bk-lead">
        {from
          ? 'Raise maintenance work for this ticket. Fill in who does it and by when.'
          : 'Assign, track and close maintenance and facilities work.'}
      </p>
      <form
        id="wo-new-form"
        className="bk-form bk-form--grid"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="bk-field bk-span2">
          <span>Title</span>
          <input type="text" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <label className="bk-field bk-span2">
          <span>Details (optional)</span>
          <textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        <label className="bk-field">
          <span>Department</span>
          <select
            value={department}
            onChange={(event) => {
              setDepartment(event.target.value);
              setPerson('');
            }}
          >
            <option value="">Choose a department</option>
            {departments.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="bk-field">
          <span>Campus</span>
          <select
            value={campus}
            onChange={(event) => {
              setCampus(event.target.value);
              setPerson('');
            }}
          >
            <option value="">Choose a campus</option>
            {campuses.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="bk-field">
          <span>Location (optional)</span>
          <input type="text" value={location} maxLength={150} onChange={(event) => setLocation(event.target.value)} />
        </label>
        <label className="bk-field">
          <span>Priority</span>
          <select value={priority} onChange={(event) => setPriority(event.target.value as WorkOrderPriority)}>
            {PRIORITIES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="bk-field">
          <span>Due date (optional)</span>
          <input type="date" min={today()} value={due} onChange={(event) => setDue(event.target.value)} />
        </label>
        <AssigneePicker
          department={Number(department) || 0}
          campus={Number(campus) || 0}
          person={person}
          name={name}
          onPerson={setPerson}
          onName={setName}
        />
        {from ? (
          <div className="bk-field bk-span2">
            <span>Linked ticket</span>
            <p className="bk-chip" data-testid="linked-ticket">
              {from.ticket_number}
            </p>
          </div>
        ) : (
          <label className="bk-field bk-span2">
            <span>Linked ticket (optional)</span>
            <input
              type="text"
              value={ticket}
              maxLength={50}
              placeholder="INC-… or REQ-…"
              onChange={(event) => setTicket(event.target.value)}
            />
          </label>
        )}
        {error && (
          <p className="bk-error bk-span2" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// --------------------------------------------------------------------- start

interface StartProps {
  order: WorkOrder;
  onClose: () => void;
  onStart: (fields: { assigned_to?: number; assignee_name?: string }) => Promise<void>;
}

/** Begin the work. If nobody was given it, the starter says who does it. */
export function StartWorkDialog({ order, onClose, onStart }: StartProps) {
  const [person, setPerson] = useState(order.assignee_id ? String(order.assignee_id) : '');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const given = Boolean(order.assignee);

  const save = async () => {
    if (person === OTHER && !name.trim()) return setError('Type the name of who will do it.');
    setBusy(true);
    setError('');
    try {
      await onStart(given && !person ? {} : assigneeFields(person, name));
    } catch (cause) {
      setError(message(cause, ['assigned_to', 'detail']));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Start work · ${order.code}`}
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="wo-start-form" className="bk-btn bk-btn--primary" disabled={busy}>
            {busy ? 'Starting…' : 'Start work'}
          </button>
        </div>
      }
    >
      <p className="bk-lead">{order.title}</p>
      <form
        id="wo-start-form"
        className="bk-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <AssigneePicker
          department={order.department_id}
          campus={order.campus_id}
          person={person}
          name={name}
          onPerson={setPerson}
          onName={setName}
        />
        {!person && !given && <p className="bk-muted">Leave it blank to take the work on yourself.</p>}
        {error && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// ------------------------------------------------------------------- complete

interface CompleteProps {
  order: WorkOrder;
  onClose: () => void;
  onComplete: (note: string) => Promise<void>;
}

/** Finish the work, saying what was done. */
export function CompleteWorkDialog({ order, onClose, onComplete }: CompleteProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (note.trim().length < 10) return setError('Say what was done (at least 10 characters).');
    setBusy(true);
    setError('');
    try {
      await onComplete(note.trim());
    } catch (cause) {
      setError(message(cause, ['note', 'detail']));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Mark complete · ${order.code}`}
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="wo-complete-form" className="bk-btn bk-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Mark complete'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <p className="bk-lead">{order.title}</p>
      <form
        id="wo-complete-form"
        className="bk-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="bk-field">
          <span>What was done</span>
          <textarea rows={4} value={note} onChange={(event) => setNote(event.target.value)} />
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
