import React, { useMemo, useState } from 'react';
import { useTransientMessage } from '../../hooks/useTransientMessage';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Download, Plus } from 'lucide-react';
import { PageBanner } from '../../components/PageBanner';
import { PageBackButton } from '../../components/PageBackButton';
import { useOptionalUser } from '../../context/UserContext';
import { dashboardPathForRole } from '../../api/sso';
import { useCampuses } from '../../hooks/useCatalogue';
import {
  cancelBooking,
  createBooking,
  fetchCalendar,
  fetchSchedulingRules,
  updateSchedulingRule,
  type Booking,
} from '../../api/bookings';
import { downloadText } from '../TeamWorkload/workloadFormat';
import { BookingDetailDialog, NewBookingDialog, SchedulingRulesDialog } from './BookingDialogs';
import {
  HOUR_FROM,
  HOUR_TO,
  ROW_PX,
  addDays,
  bookingsOnDay,
  buildCalendarCsv,
  formatDay,
  formatTime,
  piecesForDay,
  sameDay,
  shortRange,
  startOfDay,
  startOfWeek,
  weekTitle,
} from './calendarMath';
import './Bookings.css';

const HOURS = Array.from({ length: HOUR_TO - HOUR_FROM }, (_, index) => HOUR_FROM + index);

const hourLabel = (hour: number) => {
  const date = new Date();
  date.setHours(hour, 0, 0, 0);
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
};

/** The venue's own colour on the grid: the same venue is always the same colour. */
const colourOf = (resourceId: number) => `bk-c${resourceId % 6}`;

/**
 * Bookings and the calendar: venues and teams reserved for a time, a week at a
 * time, so a clash is seen before it happens. The server checks every clash and
 * decides what a person sees; this page draws it.
 */
export const BookingsCalendar: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useOptionalUser();
  const role = user?.profile.role ?? '';
  const backPath = dashboardPathForRole(role);

  const [anchor, setAnchor] = useState(() => startOfWeek(new Date()));
  const [campus, setCampus] = useState('');
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<Booking | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [notice, setNotice] = useTransientMessage();

  const range = useMemo(() => ({ from: anchor.toISOString(), to: addDays(anchor, 7).toISOString(), campus }), [anchor, campus]);

  const query = useQuery({
    queryKey: ['bookings', range],
    queryFn: ({ signal }) => fetchCalendar(range, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
  const data = query.data;

  const rulesQuery = useQuery({
    queryKey: ['scheduling-rules'],
    queryFn: ({ signal }) => fetchSchedulingRules(signal),
  });
  const { options: campusOptions } = useCampuses({ allowFallback: false });

  const bookings = useMemo(() => data?.bookings ?? [], [data]);
  const days = useMemo(() => {
    // Monday to Friday; the weekend only when something is booked on it.
    const week = Array.from({ length: 7 }, (_, index) => addDays(anchor, index));
    return week.filter((day, index) => index < 5 || bookingsOnDay(bookings, day).length > 0);
  }, [anchor, bookings]);

  const today = new Date();
  const campusNames = useMemo(
    () => [...new Set((data?.venues ?? []).map((venue) => venue.campus))].sort(),
    [data]
  );
  const rules = rulesQuery.data?.results ?? [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['bookings'] });

  const exportCalendar = () => {
    const stamp = anchor.toISOString().slice(0, 10);
    downloadText(`bookings-${stamp}.csv`, buildCalendarCsv(bookings));
  };

  const ruleSummary =
    rules.length === 1
      ? `${rules[0].buffer_before_minutes} minutes before / ${rules[0].buffer_after_minutes} after`
      : rules.length > 1
        ? 'Set for each department'
        : '30 minutes before / after';

  return (
    <main className="admin-main-content admin-sla-page bk-page">
      <PageBanner
        title="Bookings & calendar"
        subtitle="See venue and equipment reservations together to prevent clashes and double-booking."
      />
      <PageBackButton onClick={() => navigate(backPath)} />

      <div className="bk-actions">
        <label className="bk-select">
          <span className="bk-sr">Campus</span>
          <select value={campus} onChange={(event) => setCampus(event.target.value)} aria-label="Campus">
            <option value="">All campuses</option>
            {campusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="bk-btn" onClick={exportCalendar} disabled={bookings.length === 0}>
          <Download size={15} aria-hidden="true" /> Export calendar
        </button>
        {data?.scope.can_book && (
          <button type="button" className="bk-btn bk-btn--primary" onClick={() => setCreating(true)}>
            <Plus size={15} aria-hidden="true" /> Create booking
          </button>
        )}
      </div>

      {notice && (
        <p className="bk-saved" role="status">
          {notice}
        </p>
      )}

      <div className="bk-layout">
        <section className="bk-card" aria-label="Week calendar">
          <header className="bk-card__head">
            <div>
              <h2 data-testid="week-title">{weekTitle(anchor, addDays(anchor, 4))}</h2>
              <p className="bk-muted">
                {campusNames.length > 0 ? campusNames.join(' & ') + ' campuses' : 'No venues yet'} · Week view
              </p>
            </div>
            <div className="bk-nav">
              <button type="button" className="bk-icon" aria-label="Previous week" onClick={() => setAnchor(addDays(anchor, -7))}>
                <ChevronLeft size={16} aria-hidden="true" />
              </button>
              <button type="button" className="bk-btn" onClick={() => setAnchor(startOfWeek(new Date()))}>
                Today
              </button>
              <button type="button" className="bk-icon" aria-label="Next week" onClick={() => setAnchor(addDays(anchor, 7))}>
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </header>

          {query.isLoading ? (
            <p className="bk-muted" role="status">
              Loading the calendar…
            </p>
          ) : query.isError && !data ? (
            <p className="bk-error" role="alert">
              We couldn&apos;t load the calendar.{' '}
              <button type="button" className="bk-link" onClick={() => query.refetch()}>
                Try again
              </button>
            </p>
          ) : (
            <div className="bk-scroll">
              <div className="bk-grid" style={{ gridTemplateColumns: `64px repeat(${days.length}, minmax(130px, 1fr))` }}>
                <div className="bk-corner">Time</div>
                {days.map((day) => (
                  <div key={day.toISOString()} className={`bk-dayhead${sameDay(day, today) ? ' is-today' : ''}`}>
                    {day.toLocaleDateString(undefined, { weekday: 'short' }).toUpperCase()} {String(day.getDate()).padStart(2, '0')}
                  </div>
                ))}

                <div className="bk-hours" style={{ height: HOURS.length * ROW_PX }}>
                  {HOURS.map((hour) => (
                    <span key={hour} style={{ height: ROW_PX }}>
                      {hourLabel(hour)}
                    </span>
                  ))}
                </div>
                {days.map((day) => (
                  <div
                    key={day.toISOString()}
                    className={`bk-day${sameDay(day, today) ? ' is-today' : ''}`}
                    style={{ height: HOURS.length * ROW_PX }}
                    data-testid={`day-${day.getDate()}`}
                  >
                    {HOURS.map((hour) => (
                      <i key={hour} className="bk-line" style={{ top: (hour - HOUR_FROM) * ROW_PX }} />
                    ))}
                    {piecesForDay(bookingsOnDay(bookings, day), startOfDay(day)).map((piece, index) =>
                      piece.kind === 'booking' ? (
                        <button
                          key={`${piece.booking.id}-b-${index}`}
                          type="button"
                          className={`bk-block ${colourOf(piece.booking.resource_id)}${piece.booking.over_capacity ? ' is-over' : ''}`}
                          style={{ top: piece.top, height: piece.height, left: `${piece.left}%`, width: `calc(${piece.width}% - 4px)` }}
                          onClick={() => setOpen(piece.booking)}
                          aria-label={`${piece.booking.title}, ${piece.booking.resource}, ${shortRange(piece.booking.starts_at, piece.booking.ends_at)}`}
                          data-testid={`booking-${piece.booking.id}`}
                        >
                          <strong>{piece.booking.title || 'Booking'}</strong>
                          <span>
                            {piece.booking.resource} · {shortRange(piece.booking.starts_at, piece.booking.ends_at)}
                          </span>
                        </button>
                      ) : (
                        <div
                          key={`${piece.booking.id}-${piece.kind}-${index}`}
                          className={`bk-buffer ${colourOf(piece.booking.resource_id)}`}
                          style={{ top: piece.top, height: piece.height, left: `${piece.left}%`, width: `calc(${piece.width}% - 4px)` }}
                          aria-hidden="true"
                          data-testid={`buffer-${piece.booking.id}-${piece.kind}`}
                        />
                      )
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
          <p className="bk-hint">
            Select a booking to see its details. A shaded strip is the setup time kept clear around it. Clashes are
            checked by venue, time window, campus and setup time.
          </p>
        </section>

        <aside className="bk-side">
          <section className="bk-card" aria-label="Venue availability">
            <h2>Venue availability</h2>
            <p className="bk-muted">Today · {today.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</p>
            {(data?.venues ?? []).length === 0 ? (
              <p className="bk-muted">No bookable venues are registered yet.</p>
            ) : (
              <ul className="bk-venues">
                {(data?.venues ?? []).map((venue) => (
                  <li key={venue.id} data-testid={`venue-${venue.id}`}>
                    <span>{venue.name}</span>
                    {venue.today.length === 0 ? (
                      <span className="bk-pill bk-pill--ok">Available</span>
                    ) : (
                      <span className="bk-pill bk-pill--booked">
                        {venue.booked_now ? 'Booked now' : 'Booked'} {venue.today.map((slot) => shortRange(slot.starts_at, slot.ends_at)).join(', ')}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bk-card" aria-label="Recent booking records">
            <h2>Recent booking records</h2>
            <p className="bk-muted">Reservations submitted to the calendar</p>
            {(data?.recent ?? []).length === 0 ? (
              <p className="bk-muted">Nothing has been booked yet.</p>
            ) : (
              <ul className="bk-recent">
                {(data?.recent ?? []).map((booking) => (
                  <li key={booking.id}>
                    <div>
                      <strong>{booking.title || 'Booking'}</strong>
                      <small>
                        {booking.resource} · {formatDay(booking.starts_at)} {formatTime(booking.starts_at)}
                        {booking.ends_at ? `–${formatTime(booking.ends_at)}` : ''}
                      </small>
                    </div>
                    <span className="bk-pill bk-pill--ok">Confirmed</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bk-card" aria-label="Booking controls">
            <h2>Booking controls</h2>
            <dl className="bk-controls">
              <div>
                <dt>Default setup buffer</dt>
                <dd data-testid="rule-summary">{ruleSummary}</dd>
              </div>
              <div>
                <dt>Approval requirement</dt>
                <dd>Officer approval for shared venues</dd>
              </div>
              <div>
                <dt>Conflict handling</dt>
                <dd>Block overlapping confirmed bookings</dd>
              </div>
            </dl>
            <button type="button" className="bk-btn bk-btn--wide" onClick={() => setRulesOpen(true)}>
              Manage scheduling rules &rarr;
            </button>
          </section>
        </aside>
      </div>

      {creating && data && (
        <NewBookingDialog
          venues={data.venues}
          defaultDay={anchor > new Date() ? anchor : new Date()}
          onClose={() => setCreating(false)}
          onSave={async (payload) => {
            const made = await createBooking(payload);
            await refresh();
            setCreating(false);
            setNotice(`Booked ${made.resource}: ${made.title}.`);
          }}
        />
      )}
      {open && (
        <BookingDetailDialog
          booking={open}
          onClose={() => setOpen(null)}
          onCancel={async (reason) => {
            await cancelBooking(open.id, reason);
            await refresh();
            setOpen(null);
            setNotice(open.title ? `Booking cancelled: ${open.title}.` : 'Booking cancelled.');
          }}
        />
      )}
      {rulesOpen && (
        <SchedulingRulesDialog
          rules={rules}
          onClose={() => setRulesOpen(false)}
          onSave={async (departmentId, before, after) => {
            await updateSchedulingRule(departmentId, { buffer_before_minutes: before, buffer_after_minutes: after });
            await queryClient.invalidateQueries({ queryKey: ['scheduling-rules'] });
            await refresh();
          }}
        />
      )}
    </main>
  );
};

export default BookingsCalendar;
