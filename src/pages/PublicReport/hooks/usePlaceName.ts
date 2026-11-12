import { useEffect, useState } from 'react';
import { reverseGeocode } from '../../../api/reverseGeocode';

export interface PlaceNameState {
  /** idle: no reading yet. loading: asking. done: found one. failed: none. */
  status: 'idle' | 'loading' | 'done' | 'failed';
  /** The name of the place, once found. */
  place: string | null;
}

interface Coordinates {
  latitude: number;
  longitude: number;
  /** How close the reading is, in metres; a tighter fix narrows the search. */
  accuracy?: number;
}

interface Result {
  key: string;
  place: string | null;
}

/**
 * The name of the place a GPS reading points at. It looks the place up once
 * for each new reading and reports "loading" from the very first render of a
 * reading, so the form never flashes bare coordinates before the name arrives.
 */
export function usePlaceName(coordinates: Coordinates | null): PlaceNameState {
  const [result, setResult] = useState<Result | null>(null);
  const key = coordinates
    ? `${coordinates.latitude},${coordinates.longitude}`
    : null;

  useEffect(() => {
    if (!coordinates || !key) return;
    const controller = new AbortController();
    void reverseGeocode(
      coordinates.latitude,
      coordinates.longitude,
      controller.signal,
      coordinates.accuracy
    ).then((place) => {
      if (!controller.signal.aborted) setResult({ key, place });
    });
    return () => controller.abort();
    // The key stands for the coordinates, so a new reading is a new lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (!key) return { status: 'idle', place: null };
  if (!result || result.key !== key) return { status: 'loading', place: null };
  return result.place
    ? { status: 'done', place: result.place }
    : { status: 'failed', place: null };
}
