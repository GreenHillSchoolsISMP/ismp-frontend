/**
 * One short confirmation, held outside the page that caused it.
 *
 * Switching role sends the person to the new role's home page, so a message
 * owned by the page they were on would be thrown away by the navigation. The
 * message therefore lives here, above the pages: the header of whichever page
 * comes next reads it and shows it until it expires.
 *
 * Deliberately tiny — one message at a time, no queue, no provider — because it
 * carries exactly one kind of news: "you are now working as …".
 */

const NOTICE_MS = 6000;

type Listener = (message: string) => void;

const listeners = new Set<Listener>();
let current = "";
let timer: number | undefined;

/** The message on show right now ("" when there is none). */
export function currentContextNotice(): string {
  return current;
}

function publish(message: string): void {
  current = message;
  for (const listener of listeners) listener(message);
}

/** Shows a confirmation, replacing whatever was on show. */
export function announceContextSwitch(message: string): void {
  publish(message);
  if (timer !== undefined) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = undefined;
    publish("");
  }, NOTICE_MS);
}

/** Hears the message, starting with the one already on show. */
export function subscribeToContextNotice(listener: Listener): () => void {
  listeners.add(listener);
  listener(current);
  return () => {
    listeners.delete(listener);
  };
}
