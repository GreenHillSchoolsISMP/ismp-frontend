import type { ReactNode } from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../../../api/client';
import { FIXTURES } from '../../../test/apiMock';
import { usePublicIdentityCheck } from './usePublicIdentityCheck';

function wrapper() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}

/** Answers the app info call with the given body, whatever else is asked. */
function serveAppInfo(data: unknown) {
  vi.spyOn(apiClient, 'get').mockImplementation((async () => ({
    data,
  })) as never);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('usePublicIdentityCheck', () => {
  it('is connected when the app info says so', async () => {
    serveAppInfo({ ...FIXTURES.appInfo, features: { public_identity_check: true } });

    const { result } = renderHook(() => usePublicIdentityCheck(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current).toBe(true));
    expect(apiClient.get).toHaveBeenCalledWith('/app-info/');
  });

  it('is not connected when the field is missing', async () => {
    serveAppInfo(FIXTURES.appInfo);

    const { result } = renderHook(() => usePublicIdentityCheck(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  it('is not connected when the field is false', async () => {
    serveAppInfo({
      ...FIXTURES.appInfo,
      features: { public_identity_check: false },
    });

    const { result } = renderHook(() => usePublicIdentityCheck(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  it('is not connected when the app info cannot be read', async () => {
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));

    const { result } = renderHook(() => usePublicIdentityCheck(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(apiClient.get).toHaveBeenCalled());
    expect(result.current).toBe(false);
  });

  it('reads the app info once and keeps the answer for the visit', async () => {
    serveAppInfo({ ...FIXTURES.appInfo, features: { public_identity_check: true } });

    const { result, rerender } = renderHook(() => usePublicIdentityCheck(), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(result.current).toBe(true));
    rerender();

    expect(apiClient.get).toHaveBeenCalledTimes(1);
  });
});
