import { useCallback, useState } from 'react';
import {
  endLegacySession,
  endSession,
  forgetSignInState,
  isSsoEnabled,
  rememberSignedOut,
} from '../api/sso';
import { DEMO_LOGIN_PATH, isDemoLoginEnabled } from '../api/demoLogin';
import { queryClient } from '../api/queryClient';
import { useOptionalUser } from '../context/UserContext';
import { clearAccountData } from '../utils/accountStorage';

export interface SignOutState {
  /** Ends the session everywhere and takes the person to the sign-in page. */
  signOut: () => Promise<void>;
  signingOut: boolean;
  error: string;
}

/** Where a deployment without the GreenHill sign-out page sends people. */
const SIGN_IN_PATH = '/login';

const noop = () => undefined;

/**
 * The one sign-out flow for the whole app: the sidebar account menu and the
 * settings page both use it.
 *
 * 1. The session is ended on the server (tokens revoked, cookie cleared). If
 *    that fails the person stays signed in and is told so; nothing is wiped.
 * 2. This browser forgets them: their records, the half-finished sign-in, the
 *    profile in memory and every cached answer from the API (so Back cannot
 *    redraw a ticket list from the cache). Their notifications on the server
 *    are left alone; only this browser's copy goes.
 * 3. The browser leaves for the sign-out page, which ends the sign-in
 *    everywhere and returns to the sign-in page. Leaving by replacing the
 *    entry keeps the sign-out out of history: Back cannot return to it.
 */
export function useSignOut(): SignOutState {
  // The header also renders outside a session (public pages, tests); there is
  // then nothing in memory to forget, so the local steps become no-ops.
  const user = useOptionalUser();
  const resetProfile = user?.resetProfile ?? noop;
  const markSignedOut = user?.signOut ?? noop;
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const signOut = useCallback(async () => {
    setError('');
    setSigningOut(true);

    let destination = SIGN_IN_PATH;
    try {
      if (isDemoLoginEnabled()) {
        // A demo account has no GreenHill session: end the server login and
        // return to the demo sign-in.
        await endLegacySession();
        destination = DEMO_LOGIN_PATH;
      } else if (isSsoEnabled()) {
        destination = await endSession();
      } else {
        await endLegacySession();
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not end the GreenHill sign-in session. Please try again.'
      );
      setSigningOut(false);
      return;
    }

    clearAccountData();
    forgetSignInState();
    // After the global sign-out, auth brings the browser back to ISMP. From
    // there the person is sent to the GreenHill workspace (the page listing
    // every system) rather than being signed straight back in.
    if (!isDemoLoginEnabled() && isSsoEnabled()) rememberSignedOut();
    resetProfile();
    markSignedOut();
    void queryClient.cancelQueries();
    queryClient.clear();

    // Stays "signing out" until the page is replaced, so it cannot be pressed twice.
    window.location.replace(destination);
  }, [markSignedOut, resetProfile]);

  return { signOut, signingOut, error };
}
