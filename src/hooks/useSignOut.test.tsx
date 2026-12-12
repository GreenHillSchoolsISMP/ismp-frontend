import React from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '../api/client';
import { installApiMock } from '../test/apiMock';
import { ACCOUNT_STORAGE_KEYS } from '../utils/accountStorage';
import { useSignOut } from './useSignOut';

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || 'http://localhost:8000'
).replace(/\/$/, '');

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001/api/v1'
).replace(/\/$/, '');

const SESSION_USER = {
  id: 7,
  email: 'person@greenhill.edu',
  name: 'Person Example',
  role: 'Staff',
  is_staff: true,
};

/** What auth's sign-out page looks like once the backend has built it. */
const LOGOUT_URL =
  `${AUTH_API_URL}/o/logout/?client_id=ismp` +
  '&id_token_hint=stored-id-token' +
  '&post_logout_redirect_uri=https%3A%2F%2Fismp.test%2Flogin' +
  '&state=st-9';

type FetchCall = { url: string; init?: RequestInit };

function jsonResponse(payload: unknown, ok = true) {
  return {
    ok,
    status: ok ? 200 : 500,
    json: async () => payload,
  } as unknown as Response;
}

/**
 * Answers only the two calls the sign-out path makes. Every other address would
 * reach the network, which a test must never do.
 */
function installFetch(logoutOk = true) {
  const calls: FetchCall[] = [];
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    calls.push({ url, init });
    if (url === `${API_BASE_URL}/auth/session/`) {
      return jsonResponse({ signed_in: true, user: SESSION_USER });
    }
    if (url === `${API_BASE_URL}/auth/logout/`) {
      return logoutOk
        ? jsonResponse({ signed_in: false, logout_url: LOGOUT_URL })
        : jsonResponse({ detail: 'gone' }, false);
    }
    return jsonResponse({ detail: 'not mocked' }, false);
  });
  vi.stubGlobal('fetch', fetchMock);
  return calls;
}

const redirectTo = vi.fn();
let restoreLocation: () => void = () => {};

/*
 * jsdom cannot navigate and its location object cannot be patched in place, so
 * the whole object is swapped for a stand-in while the sign-out runs. The
 * original is restored after every test.
 */
function spyOnRedirect() {
  const original = window.location;
  Object.defineProperty(window, 'location', {
    value: { ...original, replace: redirectTo },
    configurable: true,
    writable: true,
  });
  restoreLocation = () => {
    Object.defineProperty(window, 'location', {
      value: original,
      configurable: true,
      writable: true,
    });
  };
}

/**
 * The smallest screen that can end a session: the one button the header menu
 * and the app both hang the flow on, plus the message when it fails.
 */
const SignOutHarness: React.FC = () => {
  const { signOut, signingOut, error } = useSignOut();
  return (
    <>
      <button type="button" disabled={signingOut} onClick={() => void signOut()}>
        Sign out
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  );
};

/** Every value the page could read back out of both web storages. */
function readableStorage(): string[] {
  const values: string[] = [];
  for (const store of [window.sessionStorage, window.localStorage]) {
    for (let i = 0; i < store.length; i += 1) {
      const key = store.key(i) ?? '';
      values.push(key, store.getItem(key) ?? '');
    }
  }
  return values;
}

async function logOut() {
  render(<SignOutHarness />);
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
}

describe('useSignOut — with SSO on', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    installApiMock();
    document.cookie = 'csrftoken=logout-csrf';
    redirectTo.mockReset();
  });

  afterEach(() => {
    restoreLocation();
    document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    window.sessionStorage.clear();
    window.localStorage.clear();
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('ends the ISMP session, then leaves for auth\'s sign-out page', async () => {
    const calls = installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalledTimes(1));
    // Auth's own sign-out page ends the sign-in everywhere and brings the
    // person back to the sign-in page; it is the address the backend built.
    expect(redirectTo).toHaveBeenCalledWith(LOGOUT_URL);

    const logout = calls.find((call) => call.url.endsWith('/auth/logout/'));
    expect(logout?.init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
    });
    expect(
      (logout?.init?.headers as Record<string, string>)['X-CSRFToken']
    ).toBe('logout-csrf');
  });

  it('marks the tab as signed out, so the way back leads to the workspace', async () => {
    installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalled());
    expect(window.sessionStorage.getItem('ismp.signed_out')).toBe('1');
  });

  it('wipes the person\'s records from this browser before leaving', async () => {
    installFetch();
    spyOnRedirect();
    for (const key of ACCOUNT_STORAGE_KEYS) {
      window.localStorage.setItem(key, '[{"private":"record"}]');
    }
    window.localStorage.setItem('ismp.theme', 'dark');
    window.sessionStorage.setItem('ismp.pkce_return_to', '/officer');

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalled());
    for (const key of ACCOUNT_STORAGE_KEYS) {
      expect(window.localStorage.getItem(key)).toBeNull();
    }
    // A device preference is not the person's, so it stays.
    expect(window.localStorage.getItem('ismp.theme')).toBe('dark');
    // The next person to sign in is not sent to this person's page.
    expect(window.sessionStorage.getItem('ismp.pkce_return_to')).toBeNull();
  });

  it('never deletes the person\'s notifications on the server', async () => {
    installFetch();
    spyOnRedirect();
    const post = vi.spyOn(apiClient, 'post');

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalled());
    expect(post).not.toHaveBeenCalledWith(
      '/notifications/clear/',
      expect.anything()
    );
    expect(
      post.mock.calls.some((call) => String(call[0]).includes('notifications'))
    ).toBe(false);
  });

  it('leaves nothing token-shaped behind for the page to read', async () => {
    installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalled());

    expect(readableStorage().join(' ')).not.toMatch(
      /access[_-]?token|refresh[_-]?token|id[_-]?token|bearer/i
    );
  });

  it('stays signed in, with nothing wiped, when the session could not be ended', async () => {
    installFetch(false);
    spyOnRedirect();
    window.localStorage.setItem('ismp.work-notes', '[{"keep":"me"}]');

    await logOut();

    expect(
      await screen.findByText(
        'Could not end the GreenHill sign-in session. Please try again.'
      )
    ).toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
    // Still signed in, so nothing of theirs is removed.
    expect(window.localStorage.getItem('ismp.work-notes')).toBe('[{"keep":"me"}]');
  });
});

describe('useSignOut — without the GreenHill sign-in flow', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SSO_ENABLED', 'false');
    installApiMock();
    document.cookie = 'csrftoken=logout-csrf';
    redirectTo.mockReset();
  });

  afterEach(() => {
    restoreLocation();
    document.cookie = 'csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    window.sessionStorage.clear();
    window.localStorage.clear();
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('ends the login on the server and goes to the sign-in page', async () => {
    const calls = installFetch();
    spyOnRedirect();
    window.localStorage.setItem('ismp.notifications', '[{"id":"1"}]');

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith('/login'));
    expect(calls.some((call) => call.url === `${API_BASE_URL}/auth/logout/`)).toBe(true);
    expect(window.localStorage.getItem('ismp.notifications')).toBeNull();
  });

  it('still leaves when the server cannot be reached', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      })
    );
    spyOnRedirect();

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith('/login'));
  });
});
