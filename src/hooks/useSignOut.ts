import { useCallback, useState } from 'react';
import { endSession, isSsoEnabled } from '../api/sso';
import { useNotifications } from '../context/AppDataContext';
import { useUser } from '../context/UserContext';

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

export interface SignOutState {
  /** Ends the session and redirects the person to sign in. */
  signOut: () => Promise<void>;
  signingOut: boolean;
  error: string;
}

/**
 * The one sign-out flow for the whole app: the sidebar account menu and the
 * settings page both end the session, clear local state, and leave the
 * protected page.
 */
export function useSignOut(): SignOutState {
  const { resetProfile, signOut: markSignedOut } = useUser();
  const { clearAll } = useNotifications();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const signOut = useCallback(async () => {
    setError('');
    setSigningOut(true);

    if (isSsoEnabled()) {
      try {
        const logoutUrl = await endSession();
        resetProfile();
        markSignedOut();
        clearAll();
        setSigningOut(false);
        window.location.replace(logoutUrl);
      } catch (cause) {
        setError(
          cause instanceof Error
            ? cause.message
            : 'Could not end the GreenHill sign-in session. Please try again.'
        );
        setSigningOut(false);
      }
      return;
    }

    resetProfile();
    markSignedOut();
    clearAll();
    try {
      await fetch(`${AUTH_API_URL}/auth/logout/`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // The legacy sign-out still leaves ISMP if the auth service is offline.
    }
    setSigningOut(false);
    window.location.replace('/login');
  }, [clearAll, markSignedOut, resetProfile]);

  return { signOut, signingOut, error };
}
