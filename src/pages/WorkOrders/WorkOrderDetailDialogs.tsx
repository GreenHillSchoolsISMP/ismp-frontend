import { useState } from 'react';
import { Check } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import {
  PRIORITIES,
  fetchWorkOrder,
  type WorkOrder,
  type WorkOrderEdit,
  type WorkOrderPriority,
} from '../../api/workOrders';
import { AssigneePicker, OTHER } from './WorkOrderDialogs';
import '../Bookings/Bookings.css';

function message(error: unknown, fields: string[]): string {
  const apiError = toApiError(error);
  for (const field of fields) {
    const found = apiError.fields?.[field];
    if (Array.isArray(found) && found.length > 0) return found.join(' ');
  }
  return apiError.message;
}

const stamp = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '—';

// ----------------------------------------------------------------------- edit

interface EditProps {
  order: WorkOrder;
  onClose: () => void;
  onSave: (payload: WorkOrderEdit) => Promise<void>;
}

/** Change what can change until the work is done. Department and campus stay as they are. */
export function EditWorkOrderDialog({ order, onClose, onSave }: EditProps) {
  const [title, setTitle] = useState(order.title);
  const [description, setDescription] = useState(order.description);
  const [location, setLocation] = useState(order.location);
  const [priority, setPriority] = useState<WorkOrderPriority>(order.priority);
  const [due, setDue] = useState(order.due_date ?? '');
  const [person, setPerson] = useState(order.assignee_id ? String(order.assignee_id) : order.assignee ? OTHER : '');
  const [name, setName] = useState(order.assignee_id ? '' : order.assignee);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!title.trim()) return setError('Say what the work is.');
    if (person === OTHER && !name.trim()) return setError('Type the name of who will do it.');
    const assignee =
      person === OTHER
        ? { assigned_to: null, assignee_name: name.trim() }
        : person
          ? { assigned_to: Number(person) }
          : { assigned_to: null, assignee_name: '' };
    setBusy(true);
    setError('');
    try {
      await onSave({
        title: title.trim(),
        description: description.trim(),
        location: location.trim(),
        priority,
        due_date: due || null,
        ...assignee,
      });
    } catch (cause) {
      setError(message(cause, ['title', 'due_date', 'assigned_to', 'detail']));
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`Edit work order · ${order.code}`}
      panelClassName="bk-dialog bk-dialog--wide"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="wo-edit-form" className="bk-btn bk-btn--primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save changes'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <p className="bk-lead">
        {order.department} · {order.campus}
      </p>
      <form
        id="wo-edit-form"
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
        <label className="bk-field bk-span2">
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
          <input type="date" value={due} onChange={(event) => setDue(event.target.value)} />
        </label>
        <AssigneePicker
          department={order.department_id}
          campus={order.campus_id}
          person={person}
          name={name}
          onPerson={setPerson}
          onName={setName}
        />
        {error && (
          <p className="bk-error bk-span2" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// -------------------------------------------------------------------- details

interface DetailProps {
  order: WorkOrder;
  onClose: () => void;
  /** Offered until the work is completed. */
  onEdit: (order: WorkOrder) => void;
}

/** One work order in full, with what has happened to it, newest first. */
export function WorkOrderDetailDialog({ order, onClose, onEdit }: DetailProps) {
  const detail = useQuery({
    queryKey: ['work-order', order.id],
    queryFn: ({ signal }) => fetchWorkOrder(order.id, signal),
  });
  const shown = detail.data ?? order;
  const history = detail.data?.history ?? [];

  return (
    <Modal
      open
      onClose={onClose}
      title={`${order.code} · ${order.title}`}
      panelClassName="bk-dialog bk-dialog--wide"
      footer={
        <div className="bk-dialog__footer">
          {order.status !== 'COMPLETED' && (
            <button type="button" className="bk-btn" onClick={() => onEdit(shown)} data-testid="edit-order">
              Edit
            </button>
          )}
          <button type="button" className="bk-btn bk-btn--primary" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <dl className="bk-facts">
        <div>
          <dt>Status</dt>
          <dd>
            {shown.status_label} · {shown.priority_label} priority
          </dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>{[shown.location, shown.campus, shown.department].filter(Boolean).join(' · ')}</dd>
        </div>
        <div>
          <dt>Assigned to</dt>
          <dd>{shown.assignee || 'Not assigned yet'}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{shown.due_date ? `${shown.due_date}${shown.overdue ? ' (overdue)' : ''}` : 'No due date'}</dd>
        </div>
        {shown.ticket_number && (
          <div>
            <dt>Linked ticket</dt>
            <dd>{shown.ticket_number}</dd>
          </div>
        )}
        {shown.description && (
          <div>
            <dt>Details</dt>
            <dd>{shown.description}</dd>
          </div>
        )}
        <div>
          <dt>Raised</dt>
          <dd>
            {stamp(shown.created_at)}
            {shown.created_by ? ` by ${shown.created_by}` : ''}
          </dd>
        </div>
      </dl>

      <h3 className="op-subhead">History</h3>
      {detail.isLoading ? (
        <p className="bk-muted" role="status">
          Loading the history…
        </p>
      ) : detail.isError ? (
        <p className="bk-error" role="alert">
          We couldn&apos;t load the history.
        </p>
      ) : history.length === 0 ? (
        <p className="bk-muted">Nothing has been recorded yet.</p>
      ) : (
        <ol className="op-history" data-testid="order-history">
          {history.map((entry) => (
            <li key={entry.id}>
              <strong>{entry.label}</strong>
              {entry.note && <span> · {entry.note}</span>}
              <small>
                {entry.actor || 'Someone'} · {stamp(entry.created_at)}
              </small>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
