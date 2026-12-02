/**
 * Remembers that this browser signed in at least once.
 *
 * The next visit can then draw the app frame while the session is checked
 * instead of an empty page. It is a flag, never a fact: it says "someone was
 * signed in on this browser", not who, and nothing on the skeleton is taken
 * from it. It is set only after the backend confirmed a session, and cleared as
 * soon as one ends.
 */
const KEY = 'ismp_was_signed_in';

/** True when this browser finished a sign-in before. */
export function hasSignedInBefore(): boolean {
  try {
    return window.localStorage.getItem(KEY) === '1';
  } catch {
    // Blocked storage only costs the skeleton, so this is not an error.
    return false;
  }
}

/** Called after the backend confirmed a session: the flag is never guessed. */
export function rememberSignedIn(): void {
  try {
    window.localStorage.setItem(KEY, '1');
  } catch {
    // Blocked storage only costs the skeleton, so this is not an error.
  }
}

/** Called when a session ends, so the next visit starts from the blank page. */
export function forgetSignedIn(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Blocked storage only costs the skeleton, so this is not an error.
  }
}
