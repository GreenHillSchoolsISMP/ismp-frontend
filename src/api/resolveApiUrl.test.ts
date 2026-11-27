import { afterEach, describe, expect, it } from 'vitest';
import { apiClient } from './client';
import { resolveApiUrl } from './ismp';

const original = apiClient.defaults.baseURL;

afterEach(() => {
  apiClient.defaults.baseURL = original;
});

describe('resolveApiUrl', () => {
  it('gives nothing for a missing path', () => {
    expect(resolveApiUrl(null)).toBe('');
    expect(resolveApiUrl(undefined)).toBe('');
    expect(resolveApiUrl('')).toBe('');
  });

  it('points a path at the API server when the API is on another address', () => {
    apiClient.defaults.baseURL = 'https://api.example.test/api/v1';

    expect(resolveApiUrl('/api/v1/departments/3/image/?v=card.png')).toBe(
      'https://api.example.test/api/v1/departments/3/image/?v=card.png'
    );
  });

  it('keeps a path as it is when the API shares the page address', () => {
    apiClient.defaults.baseURL = '/api/v1';

    expect(resolveApiUrl('/api/v1/departments/3/image/?v=card.png')).toBe(
      '/api/v1/departments/3/image/?v=card.png'
    );
  });

  it('leaves a full address alone', () => {
    expect(resolveApiUrl('https://cdn.example.test/card.png')).toBe(
      'https://cdn.example.test/card.png'
    );
  });
});
