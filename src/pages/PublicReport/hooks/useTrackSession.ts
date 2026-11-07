import { useCallback, useState } from 'react';
import {
  MAX_TRACK_ATTEMPTS,
  TRACK_LOCK_MINUTES,
  type TrackIdentity,
} from '../tracking';

export interface TrackSession {
  /** Who proved the report is theirs during this visit, if anyone. */
  identity: TrackIdentity | null;
  /** Searches that matched nothing since the last success. */
  failures: number;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
}

export const EMPTY_TRACK_SESSION: TrackSession = {
  identity: null,
  failures: 0,
  lockedUntil: 0,
};

export interface TrackAccess {
  session: TrackSession;
  identity: TrackIdentity | null;
  lockedUntil: number;
  /** Unsuccessful searches left before searching pauses. */
  attemptsLeft: number;
  /** True while the pause after too many failures is still running. */
  locked: boolean;
  /** Remembers who proved a report is theirs, so the next search is quicker. */
  confirm: (identity: TrackIdentity) => void;
  /** "Not you? Start again": forgets the identity and the count. */
  clear: () => void;
  recordFailure: () => void;
  lock: () => void;
  recordSuccess: () => void;
  unlock: () => void;
}

/**
 * Proof of identity and the attempt limit for the tracker. It lives for as long as the public page is open and is
 * never written to storage, so the confirmed details are kept in memory only
 * for this visit.
 */
export function useTrackSession(): TrackAccess {
  const [session, setSession] = useState<TrackSession>(EMPTY_TRACK_SESSION);

  const confirm = useCallback((identity: TrackIdentity) => {
    setSession((current) => ({
      ...current,
      identity,
      failures: 0,
    }));
  }, []);

  const clear = useCallback(() => {
    // The attempt count and any running pause survive: starting again is not a
    // way to get fresh guesses at someone else's report.
    setSession((current) => ({
      identity: null,
      failures: current.failures,
      lockedUntil: current.lockedUntil,
    }));
  }, []);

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
    identity: session.identity,
    lockedUntil: session.lockedUntil,
    attemptsLeft: Math.max(0, MAX_TRACK_ATTEMPTS - session.failures),
    locked: session.lockedUntil > Date.now(),
    confirm,
    clear,
    recordFailure,
    lock,
    recordSuccess,
    unlock,
  };
}
