/**
 * The way in for a member of staff: the address the workspace card points at
 * and the button on the public page asks for. A visitor never sees it, so the
 * public page stays the page they were given.
 */

import { isSsoEnabled, startSignIn } from '../api/sso';
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from '../api/demoLogin';
import { AUTH_LOGIN_MISSING_MESSAGE, authLoginUrl, goToSignIn } from './authLogin';

/**
 * The staff entry route. Auth's sign-in page and the workspace card use it, and
 * it is the address to add to the auth application's redirect URIs.
 */
export const STAFF_ENTRY_PATH = '/signin';

/**
 * Starts the sign-in a member of staff asked for.
 *
 * With the GreenHill flow on this is the visible authorize page at auth, which
 * is the page they came for. Without it, the address configured for the auth
 * front end is where signing in happens, and the demo build has its own form.
 */
export async function startStaffSignIn(): Promise<void> {
  if (isDemoLoginEnabled()) {
    window.location.replace(DEMO_LOGIN_PATH);
    return;
  }
  if (isSsoEnabled()) {
    await startSignIn();
    return;
  }
  const url = authLoginUrl();
  if (!url) throw new Error(AUTH_LOGIN_MISSING_MESSAGE);
  goToSignIn(url);
}
