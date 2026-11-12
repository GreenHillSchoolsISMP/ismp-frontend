import { apiClient } from './client';

/**
 * Turns a GPS reading into the name of the place, so the report says
 * "Science Block, Greenhill Academy, Kisaasi Road" instead of two numbers.
 *
 * The school's own server does the work with OpenStreetMap's free place data
 * (the named building the reporter is in or next to, then the road and area),
 * so the reporter's phone never contacts another service. The free map servers
 * can be slow, so this waits longer than a normal request; the form shows
 * "Finding the name of the place…" meanwhile. Null means it could not be found,
 * and the form then shows the coordinates instead.
 */

const TIMEOUT_MS = 20_000;

/** The place name for these coordinates, or null when it cannot be found. */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
  accuracy?: number
): Promise<string | null> {
  try {
    const { data } = await apiClient.get<{ place?: string | null }>(
      '/geocode/reverse/',
      {
        params: { lat: latitude, lng: longitude, accuracy },
        signal,
        timeout: TIMEOUT_MS,
      }
    );
    const place = typeof data?.place === 'string' ? data.place.trim() : '';
    return place || null;
  } catch {
    return null;
  }
}
