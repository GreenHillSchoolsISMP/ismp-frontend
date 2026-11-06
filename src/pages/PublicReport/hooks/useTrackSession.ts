import { useCallback, useState } from 'react';
import {
  MAX_TRACK_ATTEMPTS,
  TRACK_LOCK_MINUTES,
  type TrackIdentity,
} from '../tracking';

export interface TrackSession {
  /** Who proved the report is theirs during this visit, if anyone. */
  identity: TrackIdentity | null;
  /** True once "Confirm it's you" has been answered or skipped this visit. */
  promptSeen: boolean;
  /** Searches that matched nothing since the last success. */
  failures: number;
  /** When searching opens again after too many failures; 0 means now. */
  lockedUntil: number;
}

export const EMPTY_TRACK_SESSION: TrackSession = {
  identity: null,
  promptSeen: false,
  failures: 0,
  lockedUntil: 0,
};

export interface TrackAccess {
  session: TrackSession;
  identity: TrackIdentity | null;
  /** True once the pop-up has been dealt with this visit. */
  promptSeen: boolean;
  lockedUntil: number;
  /** True while the pause after too many failures is still running. */
  locked: boolean;
  /** Remembers a confirmed identity, so the pop-up is asked only once. */
  confirm: (identity: TrackIdentity) => void;
  /** Notices the pop-up was skipped, so it is not asked again this visit. */
  markPromptSeen: () => void;
  /** "Not you? Start again": forgets the identity and the count. */
  clear: () => void;
  recordFailure: () => void;
  lock: () => void;
  recordSuccess: () => void;
  unlock: () => void;
}

/**
 * Proof of identity, whether the pop-up has been seen, and the attempt limit
 * for the tracker. It lives for as long as the public page is open and is
 * never written to storage, so the confirmed details are kept in memory only
 * for this visit.
 */
export function useTrackSession(): TrackAccess {
  const [session, setSession] = useState<TrackSession>(EMPTY_TRACK_SESSION);

  const confirm = useCallback((identity: TrackIdentity) => {
    setSession((current) => ({
      ...current,
      identity,
      promptSeen: true,
      failures: 0,
    }));
  }, []);

  const markPromptSeen = useCallback(() => {
    setSession((current) =>
      current.promptSeen ? current : { ...current, promptSeen: true }
    );
  }, []);

  const clear = useCallback(() => {
    // The attempt count and any running pause survive: starting again is not a
    // way to get fresh guesses at someone else's report. The pop-up is asked
    // again, because nobody is known any more.
    setSession((current) => ({
      identity: null,
      promptSeen: false,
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
    promptSeen: session.promptSeen,
    lockedUntil: session.lockedUntil,
    locked: session.lockedUntil > Date.now(),
    confirm,
    markPromptSeen,
    clear,
    recordFailure,
    lock,
    recordSuccess,
    unlock,
  };
}
