/*
 * The public entry point no longer shows a sign in form of its own: it hands
 * visitors to the auth front end, whose address is configured per deployment.
 */
export const AUTH_LOGIN_MISSING_MESSAGE =
  "Sign in isn't set up yet. Please contact your administrator.";

/** The configured auth front end address, or null when it is missing. */
export function authLoginUrl(): string | null {
  const url = (import.meta.env.VITE_AUTH_LOGIN_URL ?? '').trim();
  return url === '' ? null : url;
}

export function goToSignIn(url: string): void {
  // Replace the history entry so Back does not bounce between the two apps.
  window.location.replace(url);
}
