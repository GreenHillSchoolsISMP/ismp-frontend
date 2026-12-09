import { useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, Clock, Mail, Phone } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { StatGrid } from '../../components/StatGrid/StatGrid';
import type { RequestReviewDto, ScheduleSlotDto } from '../../api/officer';
import { formatAnswer, type OfficerQueueRow } from './officerQueue';
import { shortRange } from '../Bookings/calendarMath';
import './ReviewWizard.css';

/** What approving sends to the server: what is set aside, the times, and a note. */
export interface ApprovalOffer {
  resource?: number;
  quantity?: number;
  /** Approving without setting anything aside in the register. */
  untracked?: boolean;
  override_reason?: string;
  /** A booking offered at other times than the ones asked for. */
  starts_at?: string;
  ends_at?: string;
  /** When the officer will do a task. */
  scheduled_start?: string;
  scheduled_end?: string;
  /** A note the requester reads in the approval email. */
  message?: string;
}

interface ReviewWizardProps {
  ticket: OfficerQueueRow;
  review: RequestReviewDto;
  busy: boolean;
  onClose: () => void;
  /** Resolves with a message to show, or null when the approval worked. */
  onApprove: (offer: ApprovalOffer) => Promise<string | null>;
}

const NOT_TRACKED = '__not_tracked__';
const STEPS = ['Review', 'Confirm', 'Approve'] as const;
type Step = 0 | 1 | 2;

const pad = (value: number) => String(value).padStart(2, '0');

/** An ISO time as the value of a `datetime-local` box, in the officer's own time. */
export const toInputValue = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const fromInputValue = (value: string): string | undefined => {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
};

const formatWhen = (iso: string | null | undefined): string =>
  iso ? new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || '?';

const overlaps = (slot: ScheduleSlotDto, startIso: string, endIso: string): boolean => {
  const slotStart = new Date(slot.starts_at).getTime();
  const slotEnd = slot.ends_at ? new Date(slot.ends_at).getTime() : slotStart + 3_600_000;
  return slotStart < new Date(endIso).getTime() && slotEnd > new Date(startIso).getTime();
};

interface Row {
  label: string;
  asked: string;
  offering: string;
  changed: boolean;
}

/** A coloured word that says how something compares. */
function Chip({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'info'; children: ReactNode }) {
  return <span className={`rv-chip rv-chip--${tone}`}>{children}</span>;
}

/** How much is free against how much was asked for. */
function Meter({ free, asked }: { free: number; asked: number | null }) {
  const percent = asked && asked > 0 ? Math.min(100, Math.round((free / asked) * 100)) : free > 0 ? 100 : 0;
  const tone = asked == null ? 'ok' : free >= asked ? 'ok' : free > 0 ? 'warn' : 'bad';
  return (
    <div className="rv-meter" aria-hidden="true">
      <span className={`rv-meter__fill rv-meter__fill--${tone}`} style={{ width: `${percent}%` }} />
    </div>
  );
}

/**
 * Review, Confirm, Approve. Three screens in one window:
 *
 * 1. Review: what was asked against what is available. For stock, the
 *    quantity. For a booking, the calendar of the item or venue. For a task,
 *    the officer's own calendar and workload.
 * 2. Confirm: what the officer will offer, set against what was asked for.
 * 3. Approve: exactly what the requester will be told, and who to contact.
 *
 * Nothing is saved until the last button, so closing the window changes
 * nothing.
 */
const NOTE_EXAMPLE: Record<string, string> = {
  stock: 'For example: only six are charged, the rest come on Monday.',
  booking: 'For example: the hall is free from 2 pm, not 9 am.',
  task: 'For example: your account will be ready by Friday morning.',
};
export function ReviewWizard({ ticket, review, busy, onClose, onApprove }: ReviewWizardProps) {
  const { kind, options, asked, provider, schedule } = review;
  const resources = options?.resources ?? [];
  const tracksStock = kind !== 'task' && Boolean(options?.needs_resource);

  const [step, setStep] = useState<Step>(0);
  const firstChoice = options?.suggested_id
    ? String(options.suggested_id)
    : resources.length === 1
      ? String(resources[0].id)
      : '';
  const [choice, setChoice] = useState(firstChoice);
  const defaultUnits = (id: string) => {
    const found = resources.find((item) => String(item.id) === id);
    if (!asked.quantity) return found && !found.is_bookable ? String(Math.max(found.free, 1)) : '';
    return String(found && !found.is_bookable ? Math.max(Math.min(asked.quantity, found.free), 1) : asked.quantity);
  };
  const [quantity, setQuantity] = useState(defaultUnits(firstChoice));
  const [reason, setReason] = useState('');
  const [startsAt, setStartsAt] = useState(toInputValue(asked.starts_at));
  const [endsAt, setEndsAt] = useState(toInputValue(asked.ends_at));
  const [taskStart, setTaskStart] = useState(toInputValue(asked.starts_at));
  const [taskEnd, setTaskEnd] = useState(toInputValue(asked.ends_at));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const tracked = tracksStock && choice !== '' && choice !== NOT_TRACKED;
  const resource = useMemo(() => resources.find((item) => String(item.id) === choice), [resources, choice]);
  const venue = Boolean(resource?.is_bookable);
  const units = Number(quantity);
  const validUnits = Number.isInteger(units) && units >= 1;
  const usable = resource ? resource.total - resource.under_repair : 0;
  const short = Boolean(tracked && resource && (venue ? resource.free < 1 : validUnits && units > resource.free));
  const blocked = Boolean(short && !options?.can_override);
  const windowChanged = startsAt !== toInputValue(asked.starts_at) || endsAt !== toInputValue(asked.ends_at);

  const taskStartIso = fromInputValue(taskStart);
  const taskEndIso = fromInputValue(taskEnd) ?? (taskStartIso ? new Date(new Date(taskStartIso).getTime() + 3_600_000).toISOString() : undefined);
  const taskClashes = useMemo(
    () => (taskStartIso && taskEndIso ? schedule.slots.filter((slot) => overlaps(slot, taskStartIso, taskEndIso)) : []),
    [schedule.slots, taskStartIso, taskEndIso]
  );
  const askedClashNumbers = new Set(schedule.clashes.map((slot) => slot.ticket_number));

  const askedWindow = (() => {
    const from = formatWhen(asked.starts_at);
    const until = formatWhen(asked.ends_at);
    return from && until ? `${from} to ${until}` : from ? `from ${from}` : until ? `until ${until}` : '';
  })();

  /** What was asked against what the officer is offering, for the last two screens. */
  const rows: Row[] = (() => {
    const out: Row[] = [];
    const add = (label: string, was: string, now: string, compare = true) =>
      out.push({ label, asked: was || 'Not given', offering: now || 'Not given', changed: compare && Boolean(was) && was !== now });
    if (kind !== 'task' && tracked && resource) {
      add('Item', ticket.title, `${resource.name} (${resource.code})`, false);
    }
    if (kind === 'stock' || (kind !== 'task' && tracked && !venue && asked.quantity)) {
      add('Quantity', asked.quantity ? String(asked.quantity) : '', tracked && validUnits ? String(units) : '');
    }
    if (kind !== 'task' && (asked.starts_at || asked.ends_at)) {
      add('From', formatWhen(asked.starts_at), formatWhen(fromInputValue(startsAt)));
      add('Until', formatWhen(asked.ends_at), formatWhen(fromInputValue(endsAt)));
    }
    if (kind === 'task') {
      const askedWhen = formatWhen(asked.starts_at) || formatWhen(asked.needed_by);
      const offeredEnd = fromInputValue(taskEnd);
      const offeredWhen = taskStartIso
        ? `${formatWhen(taskStartIso)}${offeredEnd ? ` to ${formatWhen(offeredEnd)}` : ''}`
        : '';
      out.push({
        label: 'When',
        asked: askedWhen || 'Not given',
        offering: offeredWhen || 'Not given',
        changed: Boolean(askedWhen) && askedWhen !== formatWhen(taskStartIso),
      });
    }
    return out.filter((row) => !(row.asked === 'Not given' && row.offering === 'Not given'));
  })();
  // A quantity that cannot be entered (nothing set aside in the register) is not a different offer.
  const noteRequired = rows.some((row) => row.changed && !(row.label === 'Quantity' && row.offering === 'Not given'));

  const validateConfirm = (): string => {
    if (kind !== 'task' && options?.needs_resource) {
      if (choice === '') return 'Choose where it comes from, or say it is not tracked in the register.';
      if (tracked) {
        if (!venue && !validUnits) return 'Enter how many to set aside, at least 1.';
        if (short && options.can_override && !reason.trim()) return 'Say why you are approving more than is free.';
      }
      const from = fromInputValue(startsAt);
      const until = fromInputValue(endsAt);
      if (from && until && new Date(until) <= new Date(from)) return 'The end must be after the start.';
    }
    if (kind === 'task') {
      if (taskEnd && !taskStart) return 'Set a start time, or clear the end time.';
      const from = fromInputValue(taskStart);
      const until = fromInputValue(taskEnd);
      if (from && until && new Date(until) <= new Date(from)) return 'The end must be after the start.';
    }
    if (noteRequired && !message.trim()) return 'Write a note telling the requester why the offer is different.';
    return '';
    
  };

  const next = () => {
    if (step === 1) {
      const problem = validateConfirm();
      if (problem) return setError(problem);
    }
    setError('');
    setStep((step + 1) as Step);
  };

  const approve = async () => {
    const offer: ApprovalOffer = {};
    if (kind !== 'task' && options?.needs_resource) {
      if (tracked) {
        offer.resource = Number(choice);
        if (!venue) offer.quantity = units;
        if (short && options.can_override) offer.override_reason = reason.trim();
        if (windowChanged) {
          offer.starts_at = fromInputValue(startsAt);
          offer.ends_at = fromInputValue(endsAt);
        }
      } else {
        offer.untracked = true;
      }
    }
    if (kind === 'task' && taskStartIso) {
      offer.scheduled_start = taskStartIso;
      const endIso = fromInputValue(taskEnd);
      if (endIso) offer.scheduled_end = endIso;
    }
    if (message.trim()) offer.message = message.trim();
    setError('');
    const problem = await onApprove(offer);
    if (problem) setError(problem);
  };

  const details = ticket.details.slice(0, 7);

  return createPortal(
    <Modal
      open
      onClose={onClose}
      title="Review this request"
      panelClassName="rv-dialog"
      footer={
        <div className="rv-footer">
          <button type="button" className="gh-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <div className="rv-footer__right">
            {step > 0 && (
              <button
                type="button"
                className="gh-btn-outline"
                onClick={() => {
                  setError('');
                  setStep((step - 1) as Step);
                }}
                disabled={busy}
                data-testid="review-back"
              >
                <ArrowLeft size={14} aria-hidden="true" /> Back
              </button>
            )}
            {step < 2 ? (
              <button
                type="button"
                className="co-act co-act--primary rv-next"
                onClick={next}
                disabled={busy || (step === 1 && blocked)}
                data-testid="review-next"
              >
                {step === 0 ? 'Next: Confirm' : 'Next: Approve'} <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className="co-act co-act--approve rv-approve"
                onClick={approve}
                disabled={busy}
                data-testid="review-approve"
              >
                <Check size={14} aria-hidden="true" />
                {busy ? 'Saving…' : short ? 'Approve over capacity' : 'Approve and email requester'}
              </button>
            )}
          </div>
        </div>
      }
    >
      <ol className="rv-steps" aria-label="Steps">
        {STEPS.map((name, index) => (
          <li
            key={name}
            className={`rv-steps__item${index === step ? ' is-active' : ''}${index < step ? ' is-done' : ''}`}
            aria-current={index === step ? 'step' : undefined}
          >
            <span className="rv-steps__dot">{index < step ? <Check size={12} aria-hidden="true" /> : index + 1}</span>
            <span className="rv-steps__name">{name}</span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <div className="rv-screen" data-testid="review-step-review">
          <section className="rv-card">
            <header className="rv-card__head">
              <h3>What was asked</h3>
              <Chip tone="info">{kind === 'stock' ? 'Borrow or issue' : kind === 'booking' ? 'Booking' : 'Task'}</Chip>
            </header>
            <p className="rv-lead">
              <strong>{ticket.id}</strong> · {ticket.title} · asked by {ticket.reportedBy}
            </p>
            {details.length > 0 && (
              <dl className="rv-facts">
                {details.map((detail) => (
                  <div key={detail.key}>
                    <dt>{detail.label}</dt>
                    <dd>{formatAnswer(detail)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          {kind !== 'task' && (
            <section className="rv-card">
              <header className="rv-card__head">
                <h3>{kind === 'stock' ? 'Asked against available' : 'Calendar'}</h3>
                {kind === 'stock' && asked.quantity != null && <Chip tone="info">{asked.quantity} asked</Chip>}
              </header>
              {askedWindow && (
                <p className="rv-lead">
                  <Clock size={13} aria-hidden="true" /> {askedWindow}
                </p>
              )}
              {!options?.needs_resource || resources.length === 0 ? (
                <p className="rv-note" data-testid="review-untracked">
                  Nothing on the register matches this request, so nothing can be set aside. You can still approve it
                  and say what you are offering.
                </p>
              ) : (
                <ul className="rv-resources">
                  {resources.map((item) => {
                    const enough = item.is_bookable ? item.free > 0 : asked.quantity == null || item.free >= asked.quantity;
                    return (
                      <li key={item.id} className="rv-resource" data-testid={`review-resource-${item.id}`}>
                        <div className="rv-resource__top">
                          <strong>
                            {item.name} <span className="rv-muted">({item.code})</span>
                          </strong>
                          <span className="rv-resource__chips">
                            {item.id === options.suggested_id && <Chip tone="info">Best match</Chip>}
                            {item.is_bookable ? (
                            <Chip tone={enough ? 'ok' : item.total - item.under_repair <= 0 ? 'warn' : 'bad'}>
                                {enough ? 'Free at that time' : item.total - item.under_repair <= 0 ? 'Under repair' : 'Booked'}
                              </Chip>
                            ) : (
                              <Chip tone={enough ? 'ok' : item.free > 0 ? 'warn' : 'bad'}>
                                {enough ? 'Enough' : item.free > 0 ? `Short by ${(asked.quantity ?? 0) - item.free}` : 'None free'}
                              </Chip>
                            )}
                          </span>
                        </div>
                        {!item.is_bookable && (
                          <>
                            <Meter free={item.free} asked={asked.quantity} />
                            <p className="rv-resource__line">
                              <strong>{item.free}</strong> free of {item.total - item.under_repair}
                              {asked.quantity != null && (
                                <>
                                  {' '}
                                  · <strong>{asked.quantity}</strong> asked
                                </>
                              )}
                            </p>
                          </>
                        )}
                        {item.is_bookable && item.clashes && item.clashes.length > 0 && (
                          <ul className="rv-slots">
                            {item.clashes.map((clash) => (
                              <li key={clash.ticket_number} className="is-clash">
                                <strong>{clash.title || 'A booking'}</strong> {shortRange(clash.starts_at, clash.ends_at)}
                                <span className="rv-muted"> · {clash.ticket_number}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                        {item.is_bookable && item.waiting && item.waiting.length > 0 && (
                          <div className="rv-waiting" data-testid="stock-waiting">
                            <p>Also waiting for {item.name} around those times:</p>
                            <ul>
                              {item.waiting.map((other) => (
                                <li key={other.ticket_number}>
                                  <strong>{other.ticket_number}</strong> · {other.title || 'a request'}
                                  {other.starts_at && ` (${shortRange(other.starts_at, other.ends_at)})`}
                                </li>
                              ))}
                            </ul>
                            <p>Whoever is approved first gets it. Decline the others and say why, so they can choose another time.</p>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}

          {kind === 'task' && (
            <section className="rv-card" data-testid="review-officer">
              <header className="rv-card__head">
                <h3>Your calendar and workload</h3>
              </header>
              <div className="rv-person">
                <span className="rv-person__avatar" aria-hidden="true">
                  {initials(provider.name)}
                </span>
                <div>
                  <strong>{provider.name || 'Whoever picks this up'}</strong>
                  <span className="rv-muted">{[provider.role, provider.department].filter(Boolean).join(' · ')}</span>
                </div>
              </div>
              <StatGrid className="rv-stats">
                <div>
                  <strong>{schedule.open}</strong>
                  <span>open tickets</span>
                </div>
                <div>
                  <strong>{schedule.waiting_review}</strong>
                  <span>waiting for review</span>
                </div>
                <div>
                  <strong>{schedule.slots.length}</strong>
                  <span>booked, next 14 days</span>
                </div>
              </StatGrid>
              {(asked.starts_at || asked.needed_by) && (
                <p className="rv-lead">
                  <Clock size={13} aria-hidden="true" />{' '}
                  {asked.starts_at ? `Asked for ${askedWindow}` : `Needed by ${formatWhen(asked.needed_by)}`}
                </p>
              )}
              {schedule.clashes.length > 0 && (
                <p className="rv-note rv-note--warn" role="status" data-testid="review-clash">
                  {schedule.clashes.length === 1 ? 'One booking' : `${schedule.clashes.length} bookings`} already overlap the time asked for.
                </p>
              )}
              {schedule.slots.length === 0 ? (
                <p className="rv-muted">Nothing is booked on your calendar for the next two weeks.</p>
              ) : (
                <ul className="rv-slots">
                  {schedule.slots.map((slot) => (
                    <li key={slot.ticket_number} className={askedClashNumbers.has(slot.ticket_number) ? 'is-clash' : ''}>
                      <strong>{slot.title || slot.ticket_number}</strong> {shortRange(slot.starts_at, slot.ends_at)}
                      <span className="rv-muted"> · {formatWhen(slot.starts_at).split(',')[0]} · {slot.ticket_number}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}

      {step === 1 && (
        <div className="rv-screen" data-testid="review-step-confirm">
          {kind !== 'task' && options?.needs_resource && (
            <section className="rv-card">
              <header className="rv-card__head">
                <h3>{kind === 'booking' ? 'What you will book' : 'What you will provide'}</h3>
              </header>
              <label className="co-act-dialog__field" htmlFor="rv-resource">
                Where it comes from
                <select
                  id="rv-resource"
                  value={choice}
                  onChange={(event) => {
                    const value = event.currentTarget.value;
                    setChoice(value);
                    setQuantity(defaultUnits(value));
                    setError('');
                  }}
                >
                  <option value="">Choose…</option>
                  {resources.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.code}) · {item.is_bookable ? (item.free > 0 ? 'free' : 'booked') : `${item.free} free`}
                    </option>
                  ))}
                  <option value={NOT_TRACKED}>Not tracked in the register</option>
                </select>
              </label>

              {tracked && !venue && (
                <label className="co-act-dialog__field" htmlFor="rv-quantity">
                  How many you will provide
                  <input
                    id="rv-quantity"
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

              {tracked && resource && (
                <p className={`rv-status${short ? ' is-short' : ' is-ok'}`} role="status" data-testid="stock-line">
                  {venue
                    ? short
                      ? `${resource.name} is already booked at the times asked for.`
                      : `${resource.name} is free at the times asked for.`
                    : short
                      ? `Only ${resource.free} of ${usable} ${resource.name} are free, and ${units} are being offered.`
                      : `${resource.free} of ${usable} ${resource.name} are free.`}
                </p>
              )}

              {(asked.starts_at || asked.ends_at || windowChanged) && tracked && (
                <div className="rv-two">
                  <label className="co-act-dialog__field" htmlFor="rv-from">
                    From
                    <input
                      id="rv-from"
                      type="datetime-local"
                      value={startsAt}
                      onChange={(event) => {
                        setStartsAt(event.currentTarget.value);
                        setError('');
                      }}
                    />
                  </label>
                  <label className="co-act-dialog__field" htmlFor="rv-until">
                    Until
                    <input
                      id="rv-until"
                      type="datetime-local"
                      value={endsAt}
                      onChange={(event) => {
                        setEndsAt(event.currentTarget.value);
                        setError('');
                      }}
                    />
                  </label>
                </div>
              )}
              {windowChanged && tracked && (
                <p className="rv-note">You changed the times. Whether they are free is checked when you approve.</p>
              )}

              {short && options.can_override && (
                <label className="co-act-dialog__field" htmlFor="rv-override">
                  {venue ? 'Why approve over the clash' : 'Why approve more than is free'}
                  <textarea
                    id="rv-override"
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
              {choice === NOT_TRACKED && (
                <p className="rv-note">
                  Nothing will be set aside in the register, so it will not stop the same units being promised twice.
                </p>
              )}
            </section>
          )}

          {kind === 'task' && (
            <section className="rv-card">
              <header className="rv-card__head">
                <h3>When you will do it</h3>
              </header>
              <div className="rv-two">
                <label className="co-act-dialog__field" htmlFor="rv-task-start">
                  <span>Start</span>
                  <input
                    id="rv-task-start"
                    type="datetime-local"
                    value={taskStart}
                    onChange={(event) => {
                      setTaskStart(event.currentTarget.value);
                      setError('');
                    }}
                  />
                </label>
                <label className="co-act-dialog__field" htmlFor="rv-task-end">
                  <span>End <span className="rv-muted">(optional)</span></span>
                  <input
                    id="rv-task-end"
                    type="datetime-local"
                    value={taskEnd}
                    onChange={(event) => {
                      setTaskEnd(event.currentTarget.value);
                      setError('');
                    }}
                  />
                </label>
              </div>
              {taskStartIso && taskClashes.length > 0 && (
                <p className="rv-status is-short" role="status" data-testid="task-clash">
                  You already have {taskClashes.map((slot) => `${slot.title || slot.ticket_number} (${shortRange(slot.starts_at, slot.ends_at)})`).join(', ')} then.
                </p>
              )}
              {taskStartIso && taskClashes.length === 0 && (
                <p className="rv-status is-ok" role="status">
                  Nothing else is booked on your calendar then.
                </p>
              )}
              {!taskStartIso && (
                <p className="rv-note">
                  No time set. The requester will not be given a time, and it will not go on your calendar.
                </p>
              )}
            </section>
          )}

          {kind !== 'task' && !options?.needs_resource && (
            <p className="rv-note">Nothing on the register matches this request, so there is nothing to set aside.</p>
          )}

          <section className="rv-card">
            <header className="rv-card__head">
              <h3>Asked against offering</h3>
            </header>
            <ComparisonTable rows={rows} />
            <label className="co-act-dialog__field" htmlFor="rv-message">
              <span>A note for the requester <span className="rv-muted">{noteRequired ? '(required)' : '(optional)'}</span></span>
              <textarea
                id="rv-message"
                rows={3}
                maxLength={1000}
                placeholder={NOTE_EXAMPLE[kind] ?? NOTE_EXAMPLE.stock}
                value={message}
                onChange={(event) => setMessage(event.currentTarget.value)}
              />
            </label>
          </section>
        </div>
      )}

      {step === 2 && (
        <div className="rv-screen" data-testid="review-step-approve">
          <p className="rv-lead">
            This is what <strong>{ticket.reportedBy}</strong> will be emailed when you approve.
          </p>
          <section className="rv-mail">
            <p className="rv-mail__subject">
              <Mail size={13} aria-hidden="true" /> {ticket.id}: Approved
            </p>
            <h3>Your request has been approved.</h3>
            <p>
              {provider.department ? `The ${provider.department} team` : 'The team'} has approved your request. What you asked for and what is being
              provided are below, with the person to contact if you need to.
            </p>
            <div className="rv-person rv-person--card">
              <span className="rv-person__avatar" aria-hidden="true">
                {initials(provider.name)}
              </span>
              <div>
                <strong>Who will provide it</strong>
                <span>
                  {provider.name || 'The officer'}
                  {provider.role ? `, ${provider.role}` : ''}
                </span>
                {provider.email && (
                  <span>
                    <Mail size={12} aria-hidden="true" /> {provider.email}
                  </span>
                )}
                {provider.phone && (
                  <span>
                    <Phone size={12} aria-hidden="true" /> {provider.phone}
                  </span>
                )}
            
              </div>
            </div>
            <ComparisonTable rows={rows} />
            {message.trim() && (
              <p className="rv-mail__note">
                <strong>A note from the team.</strong> {message.trim()}
              </p>
            )}
          </section>
        </div>
      )}

      {error && (
        <p className="co-error rv-error" role="alert">
          {error}
        </p>
      )}
    </Modal>,
    document.body
  );
}

function ComparisonTable({ rows }: { rows: Row[] }) {
  if (rows.length === 0) {
    return <p className="rv-muted">Nothing specific was asked for, so there is nothing to compare.</p>;
  }
  return (
    <table className="rv-compare" data-testid="review-compare">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">Detail</span>
          </th>
          <th scope="col">You asked for</th>
          <th scope="col">Being provided</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className={row.changed ? 'is-changed' : ''}>
            <th scope="row">{row.label}</th>
            <td>{row.asked}</td>
            <td>
              {row.offering}
              {row.changed && <Chip tone="warn">Changed</Chip>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
