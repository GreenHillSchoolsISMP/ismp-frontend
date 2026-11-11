import { useCallback, useState } from 'react';
import { endSession, isSsoEnabled } from '../api/sso';
import { useNotifications } from '../context/AppDataContext';
import { useUser } from '../context/UserContext';

export interface SignOutState {
  /** Ends the ISMP session, then leaves for the sign-in page. */
  signOut: () => Promise<void>;
  signingOut: boolean;
  error: string;
}

/**
 * The one sign-out flow for the whole app: the sidebar account menu and the
 * settings page both end the BFF session, clear local state, then hand over to
 * central auth so the person is not left half signed in.
 */
export function useSignOut(): SignOutState {
  const { resetProfile } = useUser();
  const { clearAll } = useNotifications();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const signOut = useCallback(async () => {
    setError('');
    setSigningOut(true);

    if (isSsoEnabled()) {
      try {
        const destination = await endSession();
        resetProfile();
        clearAll();
        window.location.replace(destination);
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
    clearAll();
    try {
      await fetch(`${import.meta.env.VITE_AUTH_API_URL}/auth/logout/`, {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // The legacy sign-out still leaves ISMP if the auth service is offline.
    }
    window.location.href = import.meta.env.VITE_AUTH_LOGIN_URL;
  }, [clearAll, resetProfile]);

  return { signOut, signingOut, error };
}
