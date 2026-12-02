// import React from 'react';
import { cleanup, configure, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { apiClient } from './api/client';
import { installApiMock } from './test/apiMock';
import { AUTH_LOGIN_MISSING_MESSAGE } from './utils/authLogin';

/**
 * Every route here is loaded on demand, and the whole suite runs many files at
 * once, so the import of a page can take longer than the 1 s default to settle.
 * The wait is raised instead of the test guessing a delay.
 */
configure({ asyncUtilTimeout: 15_000 });
vi.setConfig({ testTimeout: 20_000 });

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );

const LOGIN_URL = 'https://auth.example.test/sign-in';

const redirectTo = vi.fn();
let restoreLocation: () => void = () => {};

/*
 * jsdom cannot navigate, so the real location object is swapped for a stand-in
 * that records the target address. The original is restored after every test.
 */
const spyOnRedirect = () => {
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
};

describe('App routes', () => {
  beforeEach(() => {
    window.localStorage.clear();
    installApiMock();
    redirectTo.mockReset();
    spyOnRedirect();
  });

  afterEach(() => {
    cleanup();
    restoreLocation();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('keeps the root path on this app while the session flow is on', async () => {
    // With the session flow the app signs the visitor in by itself, so the root
    // path must not hand them to the auth front end first.
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            signed_in: true,
            user: {
              id: 1,
              email: 'ada@greenhill.edu',
              name: 'Ada Lovelace',
              role: 'Staff',
              is_staff: true,
            },
          }),
        } as Response)
      )
    );

    renderAt('/');

    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
    // The staff shell's own screen, not the redirect page.
    expect(document.querySelector('.signin-redirect')).toBeNull();
    expect(screen.queryByText(/Signing you in/i)).not.toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
    // Nothing was held back for a second: the home asks for its own data at once.
    await waitFor(() =>
      expect(apiClient.get).toHaveBeenCalledWith('/departments/')
    );
  });

  it('shows a plain page while the session is checked, then reports an outage', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('offline'))));

    renderAt('/staff');

    // A page in the app colour and nothing else: no logo, no words, no spinner.
    expect(screen.getByTestId('app-blank')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(/Signing you in/i)).not.toBeInTheDocument();
    expect(document.querySelector('.staff-logo')).toBeNull();

    const alert = await screen.findByRole(
      'alert',
      {},
      { timeout: 10_000 }
    );
    expect(alert).toHaveTextContent("We can't reach ISMP right now.");
    expect(
      screen.getByRole('button', { name: 'Try again' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Back to GreenHill workspace' })
    ).toHaveAttribute('href', `${LOGIN_URL}/workspaces`);
  });

  it('draws the app frame in grey for a browser that signed in before', () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    window.localStorage.setItem('ismp_was_signed_in', '1');
    // Never answered, so the session is still unknown when the frame is drawn.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));

    renderAt('/staff');

    expect(screen.getByTestId('app-skeleton')).toBeInTheDocument();
    expect(screen.queryByTestId('app-blank')).not.toBeInTheDocument();
    // Placeholders only: nothing real is shown before the session is confirmed.
    expect(
      screen.queryByText(/What do you need help with today/i)
    ).not.toBeInTheDocument();
    expect(document.querySelector('.app-container')).toBeNull();
  });

  it('keeps the page plain for a first visit, with no frame to promise', () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));

    renderAt('/staff');

    expect(screen.getByTestId('app-blank')).toBeInTheDocument();
    expect(screen.queryByTestId('app-skeleton')).not.toBeInTheDocument();
  });

  it('sends the root path to the configured sign in page', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    renderAt('/');

    expect(redirectTo).toHaveBeenCalledWith(LOGIN_URL);
    // The holding screen, not the public report page.
    expect(screen.getByRole('status')).toHaveTextContent(
      /Taking you to sign in/i
    );
    expect(
      screen.queryByRole('heading', { name: /Report an incident/ })
    ).not.toBeInTheDocument();
  });

  it('trims spaces around the configured sign in address', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', `  ${LOGIN_URL}  `);
    renderAt('/');

    expect(redirectTo).toHaveBeenCalledWith(LOGIN_URL);
  });

  it('explains that sign in is not configured when the address is missing', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
    renderAt('/');

    expect(redirectTo).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      AUTH_LOGIN_MISSING_MESSAGE
    );
    expect(
      screen.queryByRole('heading', { name: /Report an incident/ })
    ).not.toBeInTheDocument();
  });

  it('treats a blank sign in address as missing', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '   ');
    renderAt('/');

    expect(redirectTo).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      AUTH_LOGIN_MISSING_MESSAGE
    );
  });

  /* Signed out, the root path is the public page: no sign-in is started for a
   * visitor who only asked for the page. */
  it('shows the public page at the root path to a visitor who is not signed in', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ signed_in: false }),
        } as Response)
      )
    );

    renderAt('/');

    expect(
      await screen.findByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    // Nothing was sent to auth: no authorize page, no workspace, no redirect.
    expect(redirectTo).not.toHaveBeenCalled();
    expect(screen.queryByText(/Taking you to sign in/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Signing you in/i)).not.toBeInTheDocument();
    // The staff entry is offered, not taken.
    expect(
      screen.getAllByRole('button', { name: /Are you staff\? Sign in/ }).length
    ).toBeGreaterThan(0);
    expect(document.querySelector('.app-container')).toBeNull();
  });

  it('hands a staff page reached without a session to the public page', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ signed_in: false }),
        } as Response)
      )
    );

    renderAt('/tickets');

    // Replaced, not pushed: Back cannot come back to the staff page.
    expect(
      await screen.findByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
    expect(document.querySelector('.app-container')).toBeNull();
  });

  /* Same for the admin settings, which a pasted link reaches directly. */
  it('hands a pasted admin link reached without a session to the public page', async () => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({ signed_in: false }),
        } as Response)
      )
    );

    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: /Admin Dashboard/i })
    ).not.toBeInTheDocument();
  });

  it('keeps the public report page at /report', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    renderAt('/report');

    expect(
      screen.getByRole('heading', { name: /Report an incident/ })
    ).toBeInTheDocument();
    // No staff shell around the public page.
    expect(document.querySelector('.app-container')).toBeNull();
    expect(
      screen.queryByText(/What do you need help with today/i)
    ).not.toBeInTheDocument();
    // The public crest is untouched by the staff logo change.
    expect(document.querySelector('.staff-logo')).toBeNull();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('serves the staff home at /staff', async () => {
    renderAt('/staff');

    // Staff pages load on demand, so wait for the greeting to confirm Home.
    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
    expect(document.querySelector('.app-container')).not.toBeNull();
  });

  it('serves the admin dashboard at /admin', async () => {
    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Admin Dashboard/i })
    ).toBeInTheDocument();
    expect(document.querySelector('.admin-dashboard-wrapper')).not.toBeNull();
  });

  it('serves SLA configuration as its own page', async () => {
    renderAt('/sla-configuration');

    expect(
      await screen.findByRole('heading', { name: 'SLA Configuration' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Back to dashboard' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sends /login to the configured sign in page', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    renderAt('/login');

    expect(redirectTo).toHaveBeenCalledWith(LOGIN_URL);
    expect(screen.getByRole('status')).toHaveTextContent(
      /Taking you to sign in/i
    );
    expect(
      screen.queryByText(/What do you need help with today/i)
    ).not.toBeInTheDocument();
  });

  it('explains that sign in is not configured at /login when the address is missing', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
    renderAt('/login');

    expect(redirectTo).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      AUTH_LOGIN_MISSING_MESSAGE
    );
  });

  it('sends unknown paths to the configured sign in page', async () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', LOGIN_URL);
    renderAt('/no-such-page');

    expect(
      await screen.findByText(/Taking you to sign in/i)
    ).toBeInTheDocument();
    expect(redirectTo).toHaveBeenCalledWith(LOGIN_URL);
    // Unknown paths no longer show the public report page.
    expect(
      screen.queryByRole('heading', { name: /Report an incident/ })
    ).not.toBeInTheDocument();
  });

  it('explains that sign in is not configured on an unknown path', async () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
    renderAt('/no-such-page');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      AUTH_LOGIN_MISSING_MESSAGE
    );
    expect(redirectTo).not.toHaveBeenCalled();
    expect(
      screen.queryByRole('heading', { name: /Report an incident/ })
    ).not.toBeInTheDocument();
  });

  /*
   * The role below comes from `GET /api/v1/auth/session/`, the same source the
   * production app uses, so these cases cover the reported bug: every role
   * used to land on the staff dashboard.
   */
  const signInAs = (role: string) => {
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: async () => ({
            signed_in: true,
            user: {
              id: 1,
              email: 'ada@greenhill.edu',
              name: 'Ada Lovelace',
              role,
              is_staff: true,
            },
          }),
        } as Response)
      )
    );
  };

  it.each([
    'Staff',
    'Teacher',
    'Student',
    'Parent',
    'Campus Action Officer',
    'Department Supervisor',
    'Department Head',
    'Administrator',
    'Unrecognized role',
  ])('keeps Home reachable for %s at /staff/home', async (role) => {
    signInAs(role);
    renderAt('/staff/home');

    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
  });

  it('opens the admin settings for an Administrator at the root path', async () => {
    signInAs('Administrator');
    renderAt('/');

    expect(
      await screen.findByRole('heading', { name: /Admin Dashboard/i })
    ).toBeInTheDocument();
    // Straight to the page: no holding page in between.
    expect(screen.queryByTestId('app-blank')).not.toBeInTheDocument();
  });

  it('opens the campus queue for a Campus Action Officer at the root path', async () => {
    signInAs('Campus Action Officer');
    renderAt('/');

    expect(
      await screen.findByRole('heading', { name: 'Action Queue' })
    ).toBeInTheDocument();
  });

  it('opens the dashboard for a Department Supervisor at the root path', async () => {
    signInAs('Department Supervisor');
    renderAt('/');

    expect(
      await screen.findByText('Active Tickets', {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('opens the staff home for everyone else at the root path', async () => {
    signInAs('Staff');
    renderAt('/');

    expect(
      await screen.findByText(/What do you need help with today/i)
    ).toBeInTheDocument();
  });

  it('sends a signed-in officer on from the bare /staff landing', async () => {
    signInAs('Campus Action Officer');
    renderAt('/staff');

    expect(
      await screen.findByRole('heading', { name: 'Action Queue' })
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/What do you need help with today/i)
    ).not.toBeInTheDocument();
  });

  it('opens the campus queue for a Campus Action Officer', async () => {
    signInAs('Campus Action Officer');
    renderAt('/officer');

    expect(
      await screen.findByRole('heading', { name: 'Action Queue' })
    ).toBeInTheDocument();
  });

  it('opens the dashboard for a Department Head', async () => {
    signInAs('Department Head');
    renderAt('/dashboard');

    expect(
      await screen.findByText('Active Tickets', {}, { timeout: 5000 })
    ).toBeInTheDocument();
  });

  it('opens the admin settings for an Administrator', async () => {
    signInAs('Administrator');
    renderAt('/admin');

    expect(
      await screen.findByRole('heading', { name: /Admin Dashboard/i })
    ).toBeInTheDocument();
  });

  it('opens the audit log for an Administrator', async () => {
    signInAs('Administrator');
    renderAt('/admin/audit-log');

    expect(
      await screen.findByRole('heading', { name: /Ticket audit log/i })
    ).toBeInTheDocument();
  });

  it.each([
    ['Staff', '/officer', 'the campus queue'],
    ['Staff', '/dashboard', 'the dashboard'],
    ['Staff', '/admin', 'the admin settings'],
    ['Staff', '/admin/audit-log', 'the audit log'],
    ['Teacher', '/admin', 'the admin settings'],
    ['Department Supervisor', '/admin/audit-log', 'the audit log'],
    ['Campus Action Officer', '/dashboard', 'the dashboard'],
    ['Campus Action Officer', '/admin', 'the admin settings'],
    ['Department Supervisor', '/admin', 'the admin settings'],
    ['Department Head', '/officer', 'the campus queue'],
    ['Department Head', '/admin', 'the admin settings'],
  ])('refuses %s the page at %s', async (role, path, page) => {
    signInAs(role);
    renderAt(path);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/No access/i);
    expect(alert).toHaveTextContent(page);
  });
});
