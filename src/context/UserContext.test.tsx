import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { UserProvider, useUser } from './UserContext';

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

/** Shows what the provider decided, so a test can read it as text. */
function SessionProbe() {
  const { accessDenied, authError, isAuthChecking, isLoggedIn, profile } =
    useUser();
  return (
    <div>
      <span data-testid="signed-in">{String(isLoggedIn)}</span>
      <span data-testid="checking">{String(isAuthChecking)}</span>
      <span data-testid="denied">{String(accessDenied)}</span>
      <span data-testid="auth-error">{authError ?? ''}</span>
      <span data-testid="email">{profile.email}</span>
    </div>
  );
}

/** Answers `/auth/session/` and refuses everything else. */
function sessionFetch(payload: unknown) {
  return vi.fn((input: RequestInfo | URL, _init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.toString();
    if (/\/auth\/session\/?$/.test(url)) {
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => payload,
      } as Response);
    }
    return Promise.resolve({
      ok: false,
      status: 503,
      json: async () => ({}),
    } as Response);
  });
}

/** An axios-shaped rejection, which is what the client throws. */
function axiosFailure(status: number) {
  return Object.assign(new Error(`request failed with ${status}`), {
    response: { status, data: { detail: 'refused' } },
  });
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

describe('UserContext — ISMP session', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('takes who is signed in from the backend session, not from a token', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    const fetchMock = sessionFetch({
      signed_in: true,
      user: {
        id: 1,
        email: 'ada@greenhill.edu',
        name: 'Ada Lovelace',
        role: 'Administrator',
        is_staff: true,
      },
    });
    vi.stubGlobal('fetch', fetchMock);
    // The profile read fails: the identity shown must still come from the session.
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));

    render(
      <UserProvider>
        <SessionProbe />
      </UserProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('signed-in')).toHaveTextContent('true')
    );
    expect(screen.getByTestId('email')).toHaveTextContent('ada@greenhill.edu');

    // Nothing asks auth directly, and nothing ever carries a bearer token.
    const sessionCall = fetchMock.mock.calls.find(([input]) =>
      /\/auth\/session\/?$/.test(String(input))
    );
    expect(sessionCall?.[1]).toMatchObject({
      credentials: 'same-origin',
    });
    for (const [, init] of fetchMock.mock.calls) {
      expect(
        (init as RequestInit | undefined)?.headers ?? {}
      ).not.toHaveProperty('Authorization');
    }
  });

  it('shows no access when the backend refuses the signed-in account', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubGlobal(
      'fetch',
      sessionFetch({
        signed_in: true,
        user: {
          id: 2,
          email: 'guest@greenhill.edu',
          name: 'Guest',
          role: 'Staff',
          is_staff: false,
        },
      })
    );
    vi.spyOn(apiClient, 'get').mockRejectedValue(axiosFailure(403));

    render(
      <UserProvider>
        <SessionProbe />
      </UserProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('denied')).toHaveTextContent('true')
    );
    expect(screen.getByTestId('signed-in')).toHaveTextContent('false');
  });

  it('does not treat a signed-out session as someone who may use the app', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubGlobal('fetch', sessionFetch({ signed_in: false }));
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));

    render(
      <UserProvider>
        <SessionProbe />
      </UserProvider>
    );

    await waitFor(() =>
      expect(screen.getByTestId('checking')).toHaveTextContent('false')
    );
    expect(screen.getByTestId('signed-in')).toHaveTextContent('false');
  });

  it('reports ISMP as unreachable, after one retry and never more', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    const fetchMock = vi.fn(() => Promise.reject(new Error('network down')));
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(apiClient, 'get').mockRejectedValue(new Error('offline'));

    render(
      <UserProvider>
        <SessionProbe />
      </UserProvider>
    );

    // The second check is deliberate: one dropped request is not an outage.
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), {
      timeout: 5_000,
    });

    await waitFor(
      () =>
        expect(screen.getByTestId('auth-error')).toHaveTextContent(
          /can't reach ISMP right now/i
        ),
      { timeout: 5_000 }
    );
    expect(screen.getByTestId('signed-in')).toHaveTextContent('false');
    expect(screen.getByTestId('checking')).toHaveTextContent('false');

    // Stopped, so the browser cannot bounce between ISMP and auth for ever.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});