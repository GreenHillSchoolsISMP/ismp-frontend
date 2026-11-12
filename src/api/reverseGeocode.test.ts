import { afterEach, describe, expect, it, vi } from 'vitest';
import { placeNameFrom, reverseGeocode } from './reverseGeocode';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('placeNameFrom', () => {
  it('names the place, the road, the area and the town', () => {
    expect(
      placeNameFrom({
        name: 'Greenhill Academy',
        address: {
          road: 'Kisaasi Road',
          suburb: 'Kisaasi',
          city: 'Kampala',
          country: 'Uganda',
        },
      })
    ).toBe('Greenhill Academy, Kisaasi Road, Kisaasi');
  });

  it('uses the road and the town when the spot has no name', () => {
    expect(
      placeNameFrom({ address: { road: 'Kisaasi Road', city: 'Kampala' } })
    ).toBe('Kisaasi Road, Kampala');
  });

  it('does not repeat a name that appears twice', () => {
    expect(
      placeNameFrom({ name: 'Kisaasi Road', address: { road: 'Kisaasi Road', town: 'Kampala' } })
    ).toBe('Kisaasi Road, Kampala');
  });

  it('falls back to the start of the full address', () => {
    expect(
      placeNameFrom({ display_name: 'Plot 4, Some Lane, Wakiso, Central Region, Uganda' })
    ).toBe('Plot 4, Some Lane, Wakiso');
  });

  it('gives nothing when there is nothing to say', () => {
    expect(placeNameFrom({})).toBeNull();
  });
});

describe('reverseGeocode', () => {
  it('asks for the place at the coordinates and reads its name', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ address: { road: 'Kisaasi Road', city: 'Kampala' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(reverseGeocode(0.3476, 32.5825)).resolves.toBe('Kisaasi Road, Kampala');

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('lat=0.3476');
    expect(url).toContain('lon=32.5825');
    expect(url).toContain('format=jsonv2');
  });

  it('gives null when the service answers with an error', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));

    await expect(reverseGeocode(0.3, 32.5)).resolves.toBeNull();
  });

  it('gives null when the request cannot be made', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    await expect(reverseGeocode(0.3, 32.5)).resolves.toBeNull();
  });
});
