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
