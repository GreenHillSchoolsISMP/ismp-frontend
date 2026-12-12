/**
 * The working-context handle this tab was given when it last switched role.
 *
 * The backend issues the handle exactly once, in the answer to a switch, and
 * stores only its hash. Presenting it back in a request header is what lets the
 * server tell this tab apart from a second tab that switched elsewhere: a stale
 * handle is refused rather than silently re-pointed at another placement.
 *
 * It lives in `sessionStorage`, which is per tab: a reload keeps it (and so
 * keeps the check working), a second tab starts without one, and closing the
 * tab forgets it. Nothing here is a credential on its own — the session cookie
 * is still the whole of the browser's authority.
 *
 * This module imports nothing, so both the axios client and the context API can
 * read it without a circular import.
 */

const HANDLE_KEY = "ismp.context_handle";
const HEADER_KEY = "ismp.context_header";

/** The header the backend reads the handle from, unless it says otherwise. */
export const DEFAULT_CONTEXT_HEADER = "X-ISMP-Context";

/** Sent on this window when the server refuses the handle as out of date. */
export const CONTEXT_STALE_EVENT = "ismp:context-stale";

function store(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    // A browser with storage blocked still works, one tab at a time.
    return null;
  }
}

/** The handle this tab was issued, or "" when it has never switched. */
export function presentedContext(): string {
  return store()?.getItem(HANDLE_KEY) ?? "";
}

/** The header that carries the handle; the backend names it on a switch. */
export function contextHeaderName(): string {
  return store()?.getItem(HEADER_KEY) || DEFAULT_CONTEXT_HEADER;
}

/** Remembers the handle a switch just returned, and the header it travels in. */
export function rememberContext(handle: string, header = ""): void {
  const storage = store();
  if (!storage) return;
  storage.setItem(HANDLE_KEY, handle);
  if (header) storage.setItem(HEADER_KEY, header);
}

/** Forgets the handle, so the next request presents none at all. */
export function forgetContext(): void {
  const storage = store();
  if (!storage) return;
  storage.removeItem(HANDLE_KEY);
  storage.removeItem(HEADER_KEY);
}

/**
 * Says the presented handle was refused because the account's context moved on
 * (another tab or device switched). The handle is dropped — from here on the
 * live row is authoritative for this tab — and whoever draws the active role is
 * told to re-read it.
 */
export function contextWentStale(): void {
  if (!presentedContext()) return;
  forgetContext();
  window.dispatchEvent(new Event(CONTEXT_STALE_EVENT));
}
