import { useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { Check } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { DateTimeAmPm } from '../../components/ReportForm/parts/DateTimeAmPm';
import { toApiError } from '../../api/client';
import type { Booking, Clash, NewBooking, SchedulingRule, VenueToday } from '../../api/bookings';
import { formatRange, shortRange } from './calendarMath';

/** Local "YYYY-MM-DDTHH:mm" for a date, the way the time picker stores it. */
const local = (date: Date) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

/** The next whole hour, so a new booking starts at a sensible time. */
const nextHour = () => {
  const date = new Date();
  date.setMinutes(0, 0, 0);
  date.setHours(date.getHours() + 1);
  return date;
};

function failure(error: unknown, fields: string[]): { message: string; clashes: Clash[]; canOverride: boolean } {
  const apiError = toApiError(error);
  for (const field of fields) {
    const messages = apiError.fields?.[field];
    if (Array.isArray(messages) && messages.length > 0) {
      return { message: messages.join(' '), clashes: [], canOverride: false };
    }
  }
  const body = (error as { response?: { data?: { clashes?: Clash[]; can_override?: boolean } } }).response?.data;
  return { message: apiError.message, clashes: body?.clashes ?? [], canOverride: Boolean(body?.can_override) };
}

// ------------------------------------------------------------------ new booking

interface NewProps {
  venues: VenueToday[];
  /** The day to start on: the one the calendar is showing. */
  defaultDay?: Date;
  onClose: () => void;
  onSave: (payload: NewBooking) => Promise<void>;
}

/**
 * Book a venue straight on the calendar. A clash is refused and says who holds
 * the time; a department head or administrator may go ahead with a reason.
 */
export function NewBookingDialog({ venues, defaultDay, onClose, onSave }: NewProps) {
  const first = nextHour();
  if (defaultDay) {
    first.setFullYear(defaultDay.getFullYear(), defaultDay.getMonth(), defaultDay.getDate());
  }
  const [venue, setVenue] = useState(venues.length === 1 ? String(venues[0].id) : '');
  const [title, setTitle] = useState('');
  const [starts, setStarts] = useState(local(first));
  const [ends, setEnds] = useState(local(new Date(first.getTime() + 60 * 60 * 1000)));
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [clashes, setClashes] = useState<Clash[]>([]);
  const [canOverride, setCanOverride] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    if (!venue) return setError('Choose the venue.');
    if (!title.trim()) return setError('Say what the booking is for.');
    if (!starts || !ends) return setError('Choose when it starts and ends.');
    if (new Date(ends) <= new Date(starts)) return setError('The end must be after the start.');
    if (clashes.length > 0 && canOverride && !reason.trim()) {
      return setError('Say why this booking must go ahead over the clash.');
    }
    setBusy(true);
    setError('');
    try {
      await onSave({
        resource: Number(venue),
        title: title.trim(),
        starts_at: new Date(starts).toISOString(),
        ends_at: new Date(ends).toISOString(),
        notes: notes.trim(),
        ...(clashes.length > 0 && canOverride ? { override_reason: reason.trim() } : {}),
      });
    } catch (cause) {
      const problem = failure(cause, ['resource', 'title', 'starts_at', 'ends_at']);
      setError(problem.message);
      setClashes(problem.clashes);
      setCanOverride(problem.canOverride);
      setBusy(false);
    }
  };

  const clashing = clashes.length > 0;

  return (
    <Modal
      open
      onClose={onClose}
      title="Create booking"
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" form="bk-new-form" className="bk-btn bk-btn--primary" disabled={busy || (clashing && !canOverride)}>
            {busy ? 'Saving…' : clashing && canOverride ? 'Book over the clash' : 'Create booking'}
            {!busy && <Check size={15} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <form
        id="bk-new-form"
        className="bk-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <label className="bk-field">
          <span>Venue</span>
          <select
            value={venue}
            onChange={(event) => {
              setVenue(event.target.value);
              setClashes([]);
              setError('');
            }}
          >
            <option value="">Choose a venue</option>
            {venues.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.campus}
              </option>
            ))}
          </select>
        </label>
        <label className="bk-field">
          <span>What it is for</span>
          <input type="text" value={title} maxLength={200} onChange={(event) => setTitle(event.target.value)} />
        </label>
        <div className="bk-field">
          <span>Starts</span>
          <DateTimeAmPm
            id="bk-start"
            groupLabel="Starts"
            value={starts}
            onChange={(next) => {
              setStarts(next);
              setClashes([]);
            }}
            required
          />
        </div>
        <div className="bk-field">
          <span>Ends</span>
          <DateTimeAmPm
            id="bk-end"
            groupLabel="Ends"
            value={ends}
            onChange={(next) => {
              setEnds(next);
              setClashes([]);
            }}
            required
          />
        </div>
        <label className="bk-field">
          <span>Notes (optional)</span>
          <textarea rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>

        {clashing && (
          <div className="bk-clash" role="alert" data-testid="booking-clash">
            <p>{error}</p>
            <ul>
              {clashes.map((clash, index) => (
                <li key={`${clash.ticket_number}-${index}`}>
                  <strong>{clash.title || 'A booking'}</strong> · {shortRange(clash.starts_at, clash.ends_at)}
                  {clash.ticket_number ? ` · ${clash.ticket_number}` : ''}
                </li>
              ))}
            </ul>
            {canOverride ? (
              <label className="bk-field">
                <span>Why it must go ahead</span>
                <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
              </label>
            ) : (
              <p>Choose another time or venue. Only a department head or administrator can book over a clash.</p>
            )}
          </div>
        )}
        {error && !clashing && (
          <p className="bk-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
}

// -------------------------------------------------------------- booking details

interface DetailProps {
  booking: Booking;
  onClose: () => void;
  onCancel: (reason: string) => Promise<void>;
}

/** One booking: what, where, when, who, and a way to cancel one made here. */
export function BookingDetailDialog({ booking, onClose, onCancel }: DetailProps) {
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const direct = booking.source === 'direct';

  const cancel = async () => {
    setBusy(true);
    setError('');
    try {
      await onCancel(reason.trim());
    } catch (cause) {
      setError(failure(cause, ['detail']).message);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={booking.title || 'Booking'}
      panelClassName="bk-dialog"
      footer={
        <div className="bk-dialog__footer">
          {direct && !cancelling && (
            <button type="button" className="bk-btn bk-btn--danger" onClick={() => setCancelling(true)}>
              Cancel this booking
            </button>
          )}
          {cancelling && (
            <button type="button" className="bk-btn bk-btn--danger" onClick={cancel} disabled={busy} data-testid="confirm-cancel">
              {busy ? 'Cancelling…' : 'Yes, cancel it'}
            </button>
          )}
          <button type="button" className="bk-btn" onClick={onClose} disabled={busy}>
            Close
          </button>
        </div>
      }
    >
      <dl className="bk-facts">
        <div>
          <dt>Venue</dt>
          <dd>
            {booking.resource} · {booking.campus}
          </dd>
        </div>
        <div>
          <dt>When</dt>
          <dd>{formatRange(booking.starts_at, booking.ends_at)}</dd>
        </div>
        <div>
          <dt>Setup time kept clear</dt>
          <dd>
            {booking.buffer_before_minutes} min before, {booking.buffer_after_minutes} min after
          </dd>
        </div>
        <div>
          <dt>Booked by</dt>
          <dd>{booking.booked_by || 'Not recorded'}</dd>
        </div>
        <div>
          <dt>How</dt>
          <dd>
            {direct ? (
              'Made on the calendar'
            ) : (
              <>
                From request{' '}
                <Link to={`/officer/tickets/${encodeURIComponent(booking.ticket_number)}`}>{booking.ticket_number}</Link>
              </>
            )}
          </dd>
        </div>
        {booking.notes && (
          <div className="bk-facts__wide">
            <dt>Notes</dt>
            <dd>{booking.notes}</dd>
          </div>
        )}
        {booking.over_capacity && (
          <div className="bk-facts__wide">
            <dt>Booked over a clash</dt>
            <dd>{booking.override_reason}</dd>
          </div>
        )}
      </dl>
      {!direct && (
        <p className="bk-lead">To cancel this booking, decline the request it came from.</p>
      )}
      {cancelling && (
        <label className="bk-field">
          <span>Why (optional)</span>
          <textarea rows={2} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      )}
      {error && (
        <p className="bk-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- the rules

interface RulesProps {
  rules: SchedulingRule[];
  onClose: () => void;
  onSave: (departmentId: number, before: number, after: number) => Promise<void>;
}

/**
 * Each department's setup time: how long a venue is kept clear before and after
 * a booking. A venue can have its own, set on the resource.
 */
export function SchedulingRulesDialog({ rules, onClose, onSave }: RulesProps) {
  const [values, setValues] = useState<Record<number, { before: string; after: string }>>(
    Object.fromEntries(
      rules.map((rule) => [rule.department_id, { before: String(rule.buffer_before_minutes), after: String(rule.buffer_after_minutes) }])
    )
  );
  const [error, setError] = useState('');
  const [saved, setSaved] = useTransientMessage();
  const [busy, setBusy] = useState<number | null>(null);

  const save = async (rule: SchedulingRule) => {
    const entry = values[rule.department_id];
    const before = Number(entry.before);
    const after = Number(entry.after);
    const bad = (n: number) => !Number.isInteger(n) || n < 0 || n > 240;
    if (bad(before) || bad(after)) {
      setSaved('');
      return setError('Use a whole number of minutes from 0 to 240.');
    }
    setBusy(rule.department_id);
    setError('');
    try {
      await onSave(rule.department_id, before, after);
      setSaved(`${rule.department} saved.`);
    } catch (cause) {
      setSaved('');
      setError(failure(cause, ['buffer_before_minutes', 'buffer_after_minutes']).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Scheduling rules"
      panelClassName="bk-dialog bk-dialog--wide"
      footer={
        <div className="bk-dialog__footer">
          <button type="button" className="bk-btn" onClick={onClose}>
            Close
          </button>
        </div>
      }
    >
      <p className="bk-lead">
        Setup time is kept clear before and after each booking of a venue. Two bookings need a gap of the larger of the
        two, not both added together. A venue can have its own setup time on its resource page. Changing a rule only
        affects bookings made from now on.
      </p>
      <table className="bk-rules">
        <thead>
          <tr>
            <th scope="col">Department</th>
            <th scope="col">Before (min)</th>
            <th scope="col">After (min)</th>
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {rules.map((rule) => (
            <tr key={rule.department_id}>
              <th scope="row">
                {rule.department}
                {rule.is_default && <small> · default</small>}
              </th>
              <td>
                <input
                  type="number"
                  min={0}
                  max={240}
                  aria-label={`${rule.department}: minutes before`}
                  disabled={!rule.can_edit}
                  value={values[rule.department_id].before}
                  onChange={(event) =>
                    setValues({ ...values, [rule.department_id]: { ...values[rule.department_id], before: event.target.value } })
                  }
                />
              </td>
              <td>
                <input
                  type="number"
                  min={0}
                  max={240}
                  aria-label={`${rule.department}: minutes after`}
                  disabled={!rule.can_edit}
                  value={values[rule.department_id].after}
                  onChange={(event) =>
                    setValues({ ...values, [rule.department_id]: { ...values[rule.department_id], after: event.target.value } })
                  }
                />
              </td>
              <td>
                {rule.can_edit ? (
                  <button
                    type="button"
                    className="bk-btn"
                    disabled={busy === rule.department_id}
                    onClick={() => save(rule)}
                    aria-label={`Save ${rule.department}`}
                  >
                    {busy === rule.department_id ? 'Saving…' : 'Save'}
                  </button>
                ) : (
                  <small>Only a department head or administrator can change this.</small>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {saved && (
        <p className="bk-saved" role="status">
          {saved}
        </p>
      )}
      {error && (
        <p className="bk-error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
