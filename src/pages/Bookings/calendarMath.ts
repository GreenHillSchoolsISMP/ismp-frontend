import type { Booking } from '../../api/bookings';
import { csvCell } from '../TeamWorkload/workloadFormat';

/** The hours the week grid shows: 7 in the morning to 8 at night. */
export const HOUR_FROM = 7;
export const HOUR_TO = 20;
/** How tall one hour is on screen, in pixels. */
export const ROW_PX = 56;
const MINUTE = 60_000;

export function startOfDay(date: Date): Date {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  return day;
}

/** The Monday of the week a date is in, at midnight. */
export function startOfWeek(date: Date): Date {
  const day = startOfDay(date);
  const sinceMonday = (day.getDay() + 6) % 7;
  day.setDate(day.getDate() - sinceMonday);
  return day;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Week of 30 November – 04 December 2026". */
export function weekTitle(monday: Date, lastDay: Date): string {
  const day = (date: Date, withYear: boolean) =>
    date.toLocaleDateString(undefined, {
      day: '2-digit',
      month: 'long',
      ...(withYear ? { year: 'numeric' } : {}),
    });
  return `Week of ${day(monday, false)} – ${day(lastDay, true)}`;
}

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const formatDay = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

/** "10:00 AM – 12:00 PM", with the date when it runs past one day. */
export function formatRange(startIso: string, endIso: string | null): string {
  const start = new Date(startIso);
  if (!endIso) return `${formatDay(startIso)}, ${formatTime(startIso)} onwards`;
  const end = new Date(endIso);
  return sameDay(start, end)
    ? `${formatDay(startIso)}, ${formatTime(startIso)} – ${formatTime(endIso)}`
    : `${formatDay(startIso)} ${formatTime(startIso)} – ${formatDay(endIso)} ${formatTime(endIso)}`;
}

/** The booking's own time, shorter: "10:00 AM–12:00 PM". */
export const shortRange = (startIso: string, endIso: string | null): string =>
  endIso ? `${formatTime(startIso)}–${formatTime(endIso)}` : `${formatTime(startIso)} onwards`;

export interface Piece {
  booking: Booking;
  kind: 'booking' | 'before' | 'after';
  top: number;
  height: number;
  /** Where it sits across the column when bookings overlap, as percentages. */
  left: number;
  width: number;
}

/**
 * What one day's column draws: each booking as a block, with a lighter strip
 * for the setup time before and after it, laid out side by side where two
 * bookings (of different venues) are at the same time.
 */
export function piecesForDay(bookings: readonly Booking[], day: Date): Piece[] {
  const open = startOfDay(day).getTime() + HOUR_FROM * 60 * MINUTE;
  const close = startOfDay(day).getTime() + HOUR_TO * 60 * MINUTE;
  const toPx = (ms: number) => ((ms - open) / (60 * MINUTE)) * ROW_PX;

  const clip = (from: number, to: number): [number, number] | null => {
    const a = Math.max(from, open);
    const b = Math.min(to, close);
    return b > a ? [a, b] : null;
  };

  const cores: { booking: Booking; from: number; to: number }[] = [];
  for (const booking of bookings) {
    const start = new Date(booking.starts_at).getTime();
    const end = booking.ends_at ? new Date(booking.ends_at).getTime() : close;
    const span = clip(start, end);
    if (span) cores.push({ booking, from: span[0], to: span[1] });
  }
  cores.sort((a, b) => a.from - b.from || a.to - b.to);

  // Bookings that overlap share the column: each takes a lane, and a cluster
  // of overlapping ones is as wide as its busiest moment.
  const lanes: number[] = [];
  const laneOf = new Map<Booking, number>();
  const clusterOf = new Map<Booking, number>();
  const clusters: { members: Booking[]; end: number }[] = [];
  for (const core of cores) {
    let cluster = clusters.find((item) => core.from < item.end);
    if (!cluster) {
      cluster = { members: [], end: 0 };
      clusters.push(cluster);
      lanes.length = 0;
    }
    let lane = lanes.findIndex((end) => end <= core.from);
    if (lane === -1) {
      lane = lanes.length;
      lanes.push(core.to);
    } else {
      lanes[lane] = core.to;
    }
    laneOf.set(core.booking, lane);
    cluster.members.push(core.booking);
    cluster.end = Math.max(cluster.end, core.to);
    clusterOf.set(core.booking, clusters.indexOf(cluster));
  }
  const laneCount = (booking: Booking) => {
    const cluster = clusters[clusterOf.get(booking) as number];
    return Math.max(...cluster.members.map((member) => (laneOf.get(member) as number) + 1));
  };

  const pieces: Piece[] = [];
  for (const core of cores) {
    const count = laneCount(core.booking);
    const lane = laneOf.get(core.booking) as number;
    const left = (lane / count) * 100;
    const width = 100 / count;
    pieces.push({
      booking: core.booking,
      kind: 'booking',
      top: toPx(core.from),
      height: Math.max(toPx(core.to) - toPx(core.from), 18),
      left,
      width,
    });
    const start = new Date(core.booking.starts_at).getTime();
    const end = core.booking.ends_at ? new Date(core.booking.ends_at).getTime() : null;
    const before = clip(start - core.booking.buffer_before_minutes * MINUTE, start);
    if (before && core.booking.buffer_before_minutes > 0) {
      pieces.push({ booking: core.booking, kind: 'before', top: toPx(before[0]), height: toPx(before[1]) - toPx(before[0]), left, width });
    }
    const after = end ? clip(end, end + core.booking.buffer_after_minutes * MINUTE) : null;
    if (after && core.booking.buffer_after_minutes > 0) {
      pieces.push({ booking: core.booking, kind: 'after', top: toPx(after[0]), height: toPx(after[1]) - toPx(after[0]), left, width });
    }
  }
  return pieces;
}

/** The bookings that fall on a day, at least in part. */
export function bookingsOnDay(bookings: readonly Booking[], day: Date): Booking[] {
  const from = startOfDay(day).getTime();
  const to = from + 24 * 60 * MINUTE;
  return bookings.filter((booking) => {
    const start = new Date(booking.starts_at).getTime();
    const end = booking.ends_at ? new Date(booking.ends_at).getTime() : Number.POSITIVE_INFINITY;
    return start < to && end > from;
  });
}

const HEADERS = [
  'Venue',
  'Campus',
  'Booking',
  'Starts',
  'Ends',
  'Setup before (min)',
  'Setup after (min)',
  'Made',
  'Request',
  'Booked by',
];

/** The bookings on screen as a CSV file, in time order. */
export function buildCalendarCsv(bookings: readonly Booking[]): string {
  const lines = [HEADERS.map(csvCell).join(',')];
  for (const booking of bookings) {
    lines.push(
      [
        booking.resource,
        booking.campus,
        booking.title,
        new Date(booking.starts_at).toLocaleString(),
        booking.ends_at ? new Date(booking.ends_at).toLocaleString() : '',
        booking.buffer_before_minutes,
        booking.buffer_after_minutes,
        booking.source === 'request' ? 'From a request' : 'On the calendar',
        booking.ticket_number,
        booking.booked_by,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}
