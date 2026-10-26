import { renderHook, act, cleanup } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { useGeolocation } from './useGeolocation';

interface MockedPosition {
  coords: { latitude: number; longitude: number; accuracy: number };
}

type Success = (position: MockedPosition) => void;
type Failure = (error: {
  code: number;
  PERMISSION_DENIED: number;
  POSITION_UNAVAILABLE: number;
  TIMEOUT: number;
  message: string;
}) => void;

const POSITION: MockedPosition = {
  coords: { latitude: 5.56789, longitude: -0.23456, accuracy: 14 },
};

function failure(code: number) {
  return {
    code,
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
    message: 'browser message',
  };
}

/** Replaces the browser API for the length of one test. */
function stubGeolocation() {
  const getCurrentPosition = vi.fn(
    (_success: Success, _failure: Failure, _options?: PositionOptions) => {}
  );
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
  return getCurrentPosition;
}

function removeGeolocation() {
  Object.defineProperty(navigator, 'geolocation', {
    value: undefined,
    configurable: true,
  });
  delete (navigator as unknown as Record<string, unknown>).geolocation;
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  removeGeolocation();
});

describe('useGeolocation', () => {
  it('does not ask for a location until it is told to', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    expect(getCurrentPosition).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({ status: 'idle' });
  });

  it('waits for a high accuracy reading with a fifteen second limit', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.calls[0][2]).toEqual({
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 0,
    });
    expect(result.current.state).toEqual({ status: 'loading' });
  });

  it('keeps the reading the browser reported', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());
    act(() => getCurrentPosition.mock.calls[0][0](POSITION));

    expect(result.current.state).toEqual({
      status: 'success',
      latitude: 5.56789,
      longitude: -0.23456,
      accuracy: 14,
    });
  });

  it('explains a refused permission and points at the browser settings', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());
    act(() => getCurrentPosition.mock.calls[0][1](failure(1)));

    expect(result.current.state).toEqual({
      status: 'error',
      message:
        'Location access is blocked. Allow location for this site in your browser settings, or type the place below.',
    });
  });

  it('explains a location the phone cannot find', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());
    act(() => getCurrentPosition.mock.calls[0][1](failure(2)));

    expect(result.current.state).toEqual({
      status: 'error',
      message:
        'We couldn’t find your location. Turn on Location (GPS) in your phone settings and try again, or type the place below.',
    });
  });

  it('explains a reading that took too long', () => {
    const getCurrentPosition = stubGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());
    act(() => getCurrentPosition.mock.calls[0][1](failure(3)));

    expect(result.current.state).toEqual({
      status: 'error',
      message:
        'Getting your location took too long. Try again near a window or outdoors, or type the place below.',
    });
  });

  it('explains a browser with no geolocation at all', () => {
    removeGeolocation();
    const { result } = renderHook(() => useGeolocation());

    act(() => result.current.request());

    expect(result.current.state).toEqual({
      status: 'error',
      message:
        'This browser can’t share your location. Please type the place instead.',
    });
  });
});
