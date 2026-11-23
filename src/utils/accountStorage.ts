/**
 * What this browser keeps about the person who was signed in: their tickets,
 * notifications, bin, notes and saved filters. A shared computer must not show
 * one person's records to the next, so all of it is wiped when they sign out.
 *
 * Device preferences (theme, settings, the public page's settings) belong to
 * the browser rather than the person, so they stay.
 */
export const ACCOUNT_STORAGE_KEYS = [
  'ismp.tickets',
  'ismp.notifications',
  'ismp.bin',
  'ismp.ticket-communications',
  'ismp.ticket-escalations.v1',
  'ismp.ticket-movements',
  'ismp.ticket-progress',
  'ismp.work-notes',
  'ismp.saved-incident-filters',
  'ismp.saved-ticket-filters',
] as const;

/** Removes the signed-in person's records from this browser. Never throws. */
export function clearAccountData(): void {
  for (const key of ACCOUNT_STORAGE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Storage can be blocked; there is then nothing stored to remove.
    }
  }
}
