import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { UserProvider } from './UserContext';

/** Renders only the provider: the auth check is the first request it makes. */
function renderProvider() {
  return render(
    <UserProvider>
      <div />
    </UserProvider>
  );
}

interface PendingFetch {
  mock: ReturnType<typeof vi.fn>;
  /** Answers the pending request; fails loudly if none was made. */
  answer: () => void;
}

/** A fetch that stays pending until {@link PendingFetch.answer} is called. */
function pendingFetch(): PendingFetch {
  let finish: (() => void) | undefined;
  const mock = vi.fn(
    (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Promise<Response>((resolve) => {
        finish = () =>
          resolve({
            ok: false,
            status: 503,
            json: async () => ({}),
          } as Response);
      })
  );
  return {
    mock,
    answer: () => {
      if (!finish) throw new Error('fetch was never called');
      finish();
    },
  };
}

describe('UserContext — auth check', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('cancels the auth check when the provider unmounts', async () => {
    const { mock } = pendingFetch();
    vi.stubGlobal('fetch', mock);

    const { unmount } = renderProvider();

    await waitFor(() => expect(mock).toHaveBeenCalledTimes(1));
    const init = mock.mock.calls[0][1] as RequestInit | undefined;
    expect(init?.signal?.aborted).toBe(false);

    unmount();

    expect(init?.signal?.aborted).toBe(true);
  });

  it('drops an answer that arrives after the provider is gone', async () => {
    const { mock, answer } = pendingFetch();
    vi.stubGlobal('fetch', mock);
    const get = vi.spyOn(apiClient, 'get');

    const { unmount } = renderProvider();
    await waitFor(() => expect(mock).toHaveBeenCalledTimes(1));

    unmount();
    answer();
    // Give the late answer every chance to reach the profile read it triggers.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(get).not.toHaveBeenCalled();
  });
});
