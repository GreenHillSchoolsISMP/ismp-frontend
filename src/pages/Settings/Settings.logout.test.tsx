import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { installApiMock } from '../../test/apiMock';
import { Settings } from './Settings';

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
 * Answers auth calls made while Settings initializes and signs out. Every
 * other address would reach the network, which a test must never do.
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
    if (url === `${AUTH_API_URL}/auth/logout/`) {
      return jsonResponse({ signed_in: false });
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
    value: { ...original, replace: redirectTo, assign: vi.fn() },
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

function renderSettings() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <Settings />
      </AppProviders>
    </MemoryRouter>
  );
}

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
  renderSettings();
  await userEvent.click(await screen.findByRole('button', { name: 'Log out' }));
  await userEvent.click(screen.getByRole('button', { name: 'Yes, log out' }));
}

describe('Settings — sign out with SSO on', () => {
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

  it('ends the ISMP session and redirects to auth sign-out', async () => {
    const calls = installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() =>
      expect(calls.some((call) => call.url.endsWith('/auth/logout/'))).toBe(true)
    );
    expect(redirectTo).toHaveBeenCalledWith(LOGOUT_URL);

    const logout = calls.find((call) => call.url.endsWith('/auth/logout/'));
    expect(logout?.init).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
    });
    expect(
      (logout?.init?.headers as Record<string, string>)['X-CSRFToken']
    ).toBe('logout-csrf');

    // The logout endpoint response is not used to navigate the browser.
    expect(LOGOUT_URL).toContain('id_token_hint=stored-id-token');
    expect(LOGOUT_URL).toContain('state=st-9');
  });

  it('redirects after sign-out without leaving token-shaped data in storage', async () => {
    const calls = installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() =>
      expect(calls.some((call) => call.url.endsWith('/auth/logout/'))).toBe(true)
    );
    expect(redirectTo).toHaveBeenCalledWith(LOGOUT_URL);

    expect(readableStorage().join(' ')).not.toMatch(
      /access[_-]?token|refresh[_-]?token|id[_-]?token|bearer/i
    );
  });

  it('stays on the page and says so when the session could not be ended', async () => {
    installFetch(false);
    spyOnRedirect();

    await logOut();

    expect(
      await screen.findByText(
        'Could not end the GreenHill sign-in session. Please try again.'
      )
    ).toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('does not leave when the person changes their mind', async () => {
    installFetch();
    spyOnRedirect();

    renderSettings();
    await userEvent.click(
      await screen.findByRole('button', { name: 'Log out' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Stay signed in' })
    );

    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('redirects to sign-in after the legacy sign-out flow', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'false');
    const calls = installFetch();
    spyOnRedirect();

    await logOut();

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith('/login'));
    expect(
      calls.some((call) => call.url === `${AUTH_API_URL}/auth/logout/`)
    ).toBe(true);
  });
});
