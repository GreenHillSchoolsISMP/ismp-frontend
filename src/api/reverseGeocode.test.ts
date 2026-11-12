import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from './client';
import { reverseGeocode } from './reverseGeocode';

vi.mock('./client', () => ({
  apiClient: { get: vi.fn() },
}));

const serverGet = vi.mocked(apiClient.get);

afterEach(() => {
  serverGet.mockReset();
});

describe('reverseGeocode', () => {
  it('asks the school server and uses the name it found', async () => {
    serverGet.mockResolvedValue({ data: { place: 'Science Block, Kisaasi Road' } });

    await expect(reverseGeocode(0.3476, 32.5825, undefined, 9)).resolves.toBe(
      'Science Block, Kisaasi Road'
    );

    expect(serverGet).toHaveBeenCalledWith(
      '/geocode/reverse/',
      expect.objectContaining({ params: { lat: 0.3476, lng: 32.5825, accuracy: 9 } })
    );
  });

  it('waits long enough for the free map servers', async () => {
    serverGet.mockResolvedValue({ data: { place: 'Kisaasi Road' } });

    await reverseGeocode(0.3, 32.5);

    expect(serverGet).toHaveBeenCalledWith(
      '/geocode/reverse/',
      expect.objectContaining({ timeout: 20_000 })
    );
  });

  it('gives null when the server has no name', async () => {
    serverGet.mockResolvedValue({ data: { place: null } });

    await expect(reverseGeocode(0.3, 32.5)).resolves.toBeNull();
  });

  it('gives null when the server cannot be reached', async () => {
    serverGet.mockRejectedValue(new Error('offline'));

    await expect(reverseGeocode(0.3, 32.5)).resolves.toBeNull();
  });

  it('never talks to a map service directly', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    serverGet.mockResolvedValue({ data: { place: null } });

    await reverseGeocode(0.3, 32.5);

    expect(fetchMock).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
