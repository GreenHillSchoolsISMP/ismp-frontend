import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NOTICE_MS, useTransientMessage } from './useTransientMessage';

describe('useTransientMessage', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows a message, then clears it after ten seconds', () => {
    const { result } = renderHook(() => useTransientMessage());

    act(() => result.current[1]('WO-0001 was updated.'));
    expect(result.current[0]).toBe('WO-0001 was updated.');

    act(() => vi.advanceTimersByTime(NOTICE_MS - 1));
    expect(result.current[0]).toBe('WO-0001 was updated.');
    act(() => vi.advanceTimersByTime(1));
    expect(result.current[0]).toBe('');
  });

  it('restarts the clock when a message arrives, even the same words', () => {
    const { result } = renderHook(() => useTransientMessage());

    act(() => result.current[1]('Saved.'));
    act(() => vi.advanceTimersByTime(6000));
    act(() => result.current[1]('Saved.'));
    act(() => vi.advanceTimersByTime(6000));
    expect(result.current[0]).toBe('Saved.');
    act(() => vi.advanceTimersByTime(4000));
    expect(result.current[0]).toBe('');
  });

  it('can be cleared by hand, and does nothing after it is gone', () => {
    const { result, unmount } = renderHook(() => useTransientMessage());

    act(() => result.current[1]('Saved.'));
    act(() => result.current[1](''));
    expect(result.current[0]).toBe('');
    act(() => result.current[1]('Again.'));
    unmount();
    expect(() => vi.advanceTimersByTime(NOTICE_MS * 2)).not.toThrow();
  });
});
