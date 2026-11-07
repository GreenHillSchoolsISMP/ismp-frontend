import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useTrackSession } from './useTrackSession';
import { MAX_TRACK_ATTEMPTS } from '../tracking';

const MARY = {
  mode: 'named',
  name: 'Mary Nakimuli',
  proof: '+256772123456',
} as const;

describe('useTrackSession', () => {
  it('starts with nothing confirmed and no pause', () => {
    const { result } = renderHook(() => useTrackSession());

    expect(result.current.identity).toBeNull();
    expect(result.current.lockedUntil).toBe(0);
    expect(result.current.locked).toBe(false);
  });

  it('remembers a confirmed identity', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => result.current.confirm(MARY));

    expect(result.current.identity).toEqual(MARY);
  });

  it('pauses searching on the fifth attempt that matches nothing', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => {
      for (let attempt = 1; attempt < MAX_TRACK_ATTEMPTS; attempt += 1) {
        result.current.recordFailure();
      }
    });
    expect(result.current.locked).toBe(false);

    act(() => result.current.recordFailure());

    expect(result.current.locked).toBe(true);
    expect(result.current.lockedUntil).toBeGreaterThan(Date.now());
  });

  it('counts down the tries left before the pause', () => {
    const { result } = renderHook(() => useTrackSession());
    expect(result.current.attemptsLeft).toBe(MAX_TRACK_ATTEMPTS);

    act(() => result.current.recordFailure());
    expect(result.current.attemptsLeft).toBe(MAX_TRACK_ATTEMPTS - 1);

    act(() => result.current.recordSuccess());
    expect(result.current.attemptsLeft).toBe(MAX_TRACK_ATTEMPTS);
  });

  it('forgets the count once a search matches', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => {
      result.current.recordFailure();
      result.current.recordFailure();
    });
    act(() => result.current.recordSuccess());

    expect(result.current.session.failures).toBe(0);
  });

  it('starts again without handing back fresh guesses', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => result.current.confirm(MARY));
    act(() => {
      for (let attempt = 0; attempt < MAX_TRACK_ATTEMPTS; attempt += 1) {
        result.current.recordFailure();
      }
    });

    act(() => result.current.clear());

    expect(result.current.identity).toBeNull();
    expect(result.current.locked).toBe(true);
  });

  it('opens searching again when the pause is lifted', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => {
      for (let attempt = 0; attempt < MAX_TRACK_ATTEMPTS; attempt += 1) {
        result.current.recordFailure();
      }
    });
    act(() => result.current.unlock());

    expect(result.current.locked).toBe(false);
  });

  it('uses the backend lockout window when verification is rate limited', () => {
    const { result } = renderHook(() => useTrackSession());

    act(() => result.current.lock());

    expect(result.current.locked).toBe(true);
    expect(result.current.lockedUntil).toBeGreaterThan(Date.now());
  });
});
