import { useCallback, useState } from 'react';

/** What the location card needs to know at any moment. */
export type GeolocationState =
  | { status: 'idle' }
  | { status: 'loading' }
  | {
      status: 'success';
      latitude: number;
      longitude: number;
      accuracy: number;
    }
  | { status: 'error'; message: string };

const UNSUPPORTED =
  'This browser can’t share your location. Please type the place instead.';

/** The three failures the browser can report, in plain language. */
function messageFor(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED) {
    return 'Location access is blocked. Allow location for this site in your browser settings, or type the place below.';
  }
  if (error.code === error.POSITION_UNAVAILABLE) {
    return 'We couldn’t find your location. Turn on Location (GPS) in your phone settings and try again, or type the place below.';
  }
  return 'Getting your location took too long. Try again near a window or outdoors, or type the place below.';
}

/**
 * One-shot browser geolocation with the wording the report form shows.
 *
 * Nothing is requested until `request()` is called, so opening the form never
 * triggers a permission prompt on its own.
 */
export function useGeolocation(): {
  state: GeolocationState;
  request: () => void;
} {
  const [state, setState] = useState<GeolocationState>({ status: 'idle' });

  const request = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setState({ status: 'error', message: UNSUPPORTED });
      return;
    }

    setState({ status: 'loading' });
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        setState({ status: 'success', latitude, longitude, accuracy });
      },
      (error) => {
        setState({ status: 'error', message: messageFor(error) });
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 }
    );
  }, []);

  return { state, request };
}
