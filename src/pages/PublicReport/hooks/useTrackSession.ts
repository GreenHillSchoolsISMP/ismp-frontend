import { useCallback, useState } from 'react';
import { MAX_TRACK_ATTEMPTS, TRACK_LOCK_MINUTES } from '../tracking';

export interface TrackSession {
  /** Searches that matched nothing since the last success. */
  failures: number;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
}

export const EMPTY_TRACK_SESSION: TrackSession = {
  failures: 0,
  lockedUntil: 0,
};

export interface TrackAccess {
  session: TrackSession;
  lockedUntil: number;
  /** Unsuccessful searches left before searching pauses. */
  attemptsLeft: number;
  /** True while the pause after too many failures is still running. */
  locked: boolean;
  recordFailure: () => void;
  lock: () => void;
  recordSuccess: () => void;
  unlock: () => void;
}

/**
 * The attempt limit for the tracker. It lives for as long as the public page
 * is open and is never written to storage.
 */
export function useTrackSession(): TrackAccess {
  const [session, setSession] = useState<TrackSession>(EMPTY_TRACK_SESSION);

  const recordFailure = useCallback(() => {
    setSession((current) => {
      const failures = current.failures + 1;
      if (failures < MAX_TRACK_ATTEMPTS) return { ...current, failures };
      // The last allowed attempt has been used, so searching pauses.
      return {
        ...current,
        failures: 0,
        lockedUntil: Date.now() + TRACK_LOCK_MINUTES * 60_000,
      };
    });
  }, []);

  const lock = useCallback(() => {
    setSession((current) => ({
      ...current,
      failures: 0,
      lockedUntil: Date.now() + TRACK_LOCK_MINUTES * 60_000,
    }));
  }, []);

  const recordSuccess = useCallback(() => {
    setSession((current) =>
      current.failures ? { ...current, failures: 0 } : current
    );
  }, []);

  const unlock = useCallback(() => {
    setSession((current) =>
      current.lockedUntil ? { ...current, lockedUntil: 0 } : current
    );
  }, []);

  return {
    session,
    lockedUntil: session.lockedUntil,
    attemptsLeft: Math.max(0, MAX_TRACK_ATTEMPTS - session.failures),
    locked: session.lockedUntil > Date.now(),
    recordFailure,
    lock,
    recordSuccess,
    unlock,
  };
}
