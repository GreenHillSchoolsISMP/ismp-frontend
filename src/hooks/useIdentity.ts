import { useMemo } from 'react';
import { useOptionalUser } from '../context/UserContext';
import { identityFor, type SessionIdentity } from '../utils/identity';

/**
 * The signed-in person for the app chrome (sidebar, page headers).
 *
 * Reads the session without requiring a provider so the chrome can also be
 * rendered on its own; anything unknown falls back to `—`.
 */
export function useIdentity(): SessionIdentity {
  const user = useOptionalUser();
  const profile = user?.profile;
  const initials = user?.initials ?? '';

  return useMemo(() => identityFor(profile, initials), [profile, initials]);
}
