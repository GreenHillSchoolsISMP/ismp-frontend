/**
 * Turns a GPS reading into the name of the place, so the report says
 * "Kisaasi Road, Kampala" instead of two numbers.
 *
 * It asks OpenStreetMap's public Nominatim service, which needs no key. That
 * service is meant for light use (about one request a second), which a report
 * form that looks up one place per tap stays well inside.
 */

const ENDPOINT = 'https://nominatim.openstreetmap.org/reverse';
const TIMEOUT_MS = 7_000;

interface NominatimAddress {
  [key: string]: string | undefined;
}

interface NominatimResult {
  name?: string;
  display_name?: string;
  address?: NominatimAddress;
}

/** The first of these keys that has a value. */
function pick(address: NominatimAddress, keys: readonly string[]): string | undefined {
  for (const key of keys) {
    const value = address[key]?.trim();
    if (value) return value;
  }
  return undefined;
}

/**
 * A short, readable name: the building or place if it has one, then the road,
 * the area and the town. Repeats are dropped, and a result with nothing
 * usable gives null so the caller can fall back to the coordinates.
 */
export function placeNameFrom(result: NominatimResult): string | null {
  const address = result.address ?? {};
  const spot =
    result.name?.trim() ||
    pick(address, ['amenity', 'building', 'school', 'shop', 'tourism', 'office']);
  const road = pick(address, ['road', 'pedestrian', 'footway', 'path']);
  const area = pick(address, [
    'neighbourhood',
    'suburb',
    'quarter',
    'village',
    'hamlet',
  ]);
  const town = pick(address, [
    'city',
    'town',
    'municipality',
    'city_district',
    'county',
  ]);

  const parts: string[] = [];
  for (const part of [spot, road, area, town]) {
    if (part && !parts.some((p) => p.toLowerCase() === part.toLowerCase())) {
      parts.push(part);
    }
  }
  if (parts.length > 0) return parts.slice(0, 3).join(', ');

  const display = result.display_name
    ?.split(',')
    .map((piece) => piece.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(', ');
  return display || null;
}

/** The place name for these coordinates, or null when it cannot be found. */
export async function reverseGeocode(
  latitude: number,
  longitude: number,
  signal?: AbortSignal
): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(latitude),
      lon: String(longitude),
      zoom: '18',
      addressdetails: '1',
      'accept-language': 'en',
    });
    const response = await fetch(`${ENDPOINT}?${params.toString()}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    return placeNameFrom((await response.json()) as NominatimResult);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}
