/**
 * The latest value a `datetime-local` input accepts, in that input's own format
 * (`YYYY-MM-DDTHH:mm`, local time). Kept out of the component so the same rule
 * applies everywhere and stays easy to test.
 */
export function maxLocalDateTime(now: Date = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

/**
 * The instant behind a `datetime-local` value, as an ISO timestamp the backend
 * can store. An unreadable value is passed through untouched.
 */
export function isoFromLocalDateTime(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toISOString();
}

/**
 * When it happened, as the report reads it back: "23 Oct 2026, 09:30". An
 * unreadable value is passed through untouched.
 */
export function formatReportWhen(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;

  const day = parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const time = parsed.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day}, ${time}`;
}

/**
 * A date from the tracker, as "18 Mar, 14:05". Null when there is no date to
 * show or the server sent something unreadable, so callers can skip it.
 */
export function formatTrackDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  const day = parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
  });
  const time = parsed.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${day}, ${time}`;
}
