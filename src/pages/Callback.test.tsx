import { StrictMode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import Callback from './Callback';
import { warmLanding } from '../routePreload';
import {
  NO_ACCESS_MESSAGE,
  NO_WORKSPACE_MESSAGE,
  endSession,
  finishSignIn,
  startSignIn,
} from '../api/sso';

// The redirect itself cannot be observed in jsdom, so the three calls that
// would leave the page are replaced; `signInFailure` stays real, because what it
// decides is what these tests are about.
vi.mock('../api/sso', async () => {
  const actual =
    await vi.importActual<typeof import('../api/sso')>('../api/sso');
  return {
    ...actual,
    finishSignIn: vi.fn(),
    startSignIn: vi.fn(),
    endSession: vi.fn(),
  };
});

// Starting the role home's code early is a side effect worth watching; loading
// the real chunks in jsdom would only slow the test down.
vi.mock('../routePreload', async () => {
  const actual =
    await vi.importActual<typeof import('../routePreload')>(
      '../routePreload'
    );
  return { ...actual, warmLanding: vi.fn() };
});

const USER = {
  id: 1,
  email: 'ada@greenhill.edu',
  name: 'Ada Lovelace',
  role: 'Administrator',
  is_staff: true,
  systems: ['ISMP', 'PMS'],
};

const LOGOUT_URL =
  'https://auth.example.test/o/logout/?client_id=ismp&post_logout_redirect_uri=https%3A%2F%2Fismp.test%2Flogin';

const redirectTo = vi.fn();
let restoreLocation: () => void = () => {};

/*
 * jsdom cannot navigate and its location object cannot be patched in place, so
 * the whole object is swapped for a stand-in for every test. The address is read
 * through the original object, so whatever the test put in the address bar is
 * still what the page sees. The original is restored after every test.
 */
const spyOnRedirect = () => {
  const original = window.location;
  Object.defineProperty(window, 'location', {
    value: {
      ...original,
      get search() {
        return original.search;
      },
      get pathname() {
        return original.pathname;
      },
      get href() {
        return original.href;
      },
      get hash() {
        return original.hash;
      },
      get origin() {
        return original.origin;
      },
      replace: redirectTo,
      assign: vi.fn(),
    },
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

/** Puts the answer auth sent back in the address bar, as a browser would. */
const arriveWith = (search: string) => {
  window.history.replaceState({}, '', `/callback${search}`);
};

const renderCallback = () =>
  render(
    <MemoryRouter initialEntries={['/callback']}>
      <CurrentPath />
      <Routes>
        <Route path="/callback" element={<Callback />} />
        <Route path="/staff" element={<p>staff home</p>} />
        <Route path="/officer" element={<p>officer home</p>} />
        <Route path="/dashboard" element={<p>department dashboard</p>} />
        <Route path="/admin" element={<p>admin dashboard</p>} />
      </Routes>
    </MemoryRouter>
  );

function CurrentPath() {
  const { pathname } = useLocation();
  return <p data-testid="current-path">{pathname}</p>;
}

describe('Callback', () => {
  beforeEach(() => {
    arriveWith('');
    sessionStorage.clear();
    redirectTo.mockReset();
    // Every call that would leave the page is a stand-in, so a redirect the
    // tests do not expect still cannot move them.
    spyOnRedirect();
  });

  afterEach(() => {
    restoreLocation();
    sessionStorage.clear();
    cleanup();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it.each([
    ['Staff', '/staff', 'staff home'],
    ['Teacher', '/staff', 'staff home'],
    ['Student', '/staff', 'staff home'],
    ['Parent', '/staff', 'staff home'],
    ['Campus Action Officer', '/officer', 'officer home'],
    ['Department Supervisor', '/dashboard', 'department dashboard'],
    ['Department Head', '/dashboard', 'department dashboard'],
    ['Administrator', '/admin', 'admin dashboard'],
    ['Unrecognized role', '/staff', 'staff home'],
  ])('sends %s to %s after sign-in', async (role, destination, page) => {
    vi.mocked(finishSignIn).mockResolvedValue({ ...USER, role });
    arriveWith('?code=one-time&state=st-1');

    renderCallback();

    expect(await screen.findByText(page)).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent(destination);
    expect(finishSignIn).toHaveBeenCalledWith('one-time', 'st-1');
  });

  it('opens the page that asked for sign-in', async () => {
    vi.mocked(finishSignIn).mockResolvedValue(USER);
    arriveWith('?code=one-time&state=st-1');
    sessionStorage.setItem('ismp.pkce_return_to', '/tickets/42');

    render(
      <MemoryRouter initialEntries={['/callback']}>
        <Routes>
          <Route path="/callback" element={<Callback />} />
          <Route path="/staff" element={<p>staff home</p>} />
          <Route path="/tickets/:id" element={<p>ticket page</p>} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('ticket page')).toBeInTheDocument();
    // Remembered once only, so the next sign-in does not go back there.
    expect(sessionStorage.getItem('ismp.pkce_return_to')).toBeNull();
  });

  it('uses the one-time code once even when the effect runs twice', async () => {
    vi.mocked(finishSignIn).mockResolvedValue({ ...USER, role: 'Staff' });
    arriveWith('?code=one-time&state=st-1');

    render(
      <StrictMode>
        <MemoryRouter initialEntries={['/callback']}>
          <Routes>
            <Route path="/callback" element={<Callback />} />
            <Route path="/staff" element={<p>staff home</p>} />
            <Route path="/officer" element={<p>officer home</p>} />
            <Route path="/dashboard" element={<p>department dashboard</p>} />
            <Route path="/admin" element={<p>admin dashboard</p>} />
          </Routes>
        </MemoryRouter>
      </StrictMode>
    );

    expect(await screen.findByText('staff home')).toBeInTheDocument();
    // A second exchange would be refused by auth, so this must stay at one.
    expect(finishSignIn).toHaveBeenCalledTimes(1);
  });

  it('reports a failed exchange and offers another try', async () => {
    vi.mocked(finishSignIn).mockRejectedValue(
      new Error('Sign-in failed. Please try again.')
    );
    arriveWith('?code=one-time&state=st-1');

    renderCallback();

    expect(
      await screen.findByText('Sign-in failed. Please try again.')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
    expect(screen.queryByText('staff home')).not.toBeInTheDocument();
  });

  it('says sign-in was not completed when no answer came back', async () => {
    renderCallback();

    expect(
      await screen.findByText('Sign-in was not completed. Please try again.')
    ).toBeInTheDocument();
    expect(finishSignIn).not.toHaveBeenCalled();
  });

  it('shows the no access page when auth refuses the account', async () => {
    // A visible request: the workspace hand-off only applies to the silent one.
    sessionStorage.setItem('ismp.pkce_prompt', 'default');
    arriveWith('?error=access_denied');

    renderCallback();

    expect(await screen.findByText(NO_ACCESS_MESSAGE)).toBeInTheDocument();
    // Signing in again would only produce the same refusal.
    expect(startSignIn).not.toHaveBeenCalled();
    expect(finishSignIn).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('signs out before letting someone use another account', async () => {
    vi.mocked(endSession).mockResolvedValue(LOGOUT_URL);
    sessionStorage.setItem('ismp.pkce_prompt', 'default');
    arriveWith('?error=access_denied');

    renderCallback();
    await screen.findByText(NO_ACCESS_MESSAGE);

    await userEvent.click(
      screen.getByRole('button', { name: 'Sign in with a different account' })
    );

    await waitFor(() => expect(redirectTo).toHaveBeenCalledWith(LOGOUT_URL));
    expect(endSession).toHaveBeenCalledTimes(1);
  });

  it('sends a browser that is not signed in to the workspace', async () => {
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', 'https://auth.example.test/workspaces');
    // Left behind by the silent request this answer belongs to.
    sessionStorage.setItem('ismp.pkce_prompt', 'none');
    arriveWith('?error=login_required');

    renderCallback();

    await waitFor(() =>
      expect(redirectTo).toHaveBeenCalledWith(
        'https://auth.example.test/workspaces'
      )
    );
    // No sign-in page of our own, and no error screen: the workspace is where
    // signing in and picking a system both happen.
    expect(startSignIn).not.toHaveBeenCalled();
    expect(
      screen.queryByText('Sign-in was not completed. Please try again.')
    ).not.toBeInTheDocument();
  });

  it('asks auth again, with its sign-in page showing, after the staff entry', async () => {
    vi.mocked(startSignIn).mockResolvedValue();
    // Left behind by the quiet ask that started at /signin.
    sessionStorage.setItem('ismp.pkce_prompt', 'staff');
    arriveWith('?error=login_required');

    renderCallback();

    // No arguments: this is the visible request, the page staff came for.
    await waitFor(() => expect(startSignIn).toHaveBeenCalledWith());
    // The workspace is not where a member of staff signing in should end up.
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('shows the error screen instead of asking auth for ever from the staff entry', async () => {
    vi.mocked(startSignIn).mockResolvedValue();
    sessionStorage.setItem('ismp.pkce_prompt', 'staff');
    // The one visible attempt has already been used by this tab.
    sessionStorage.setItem('ismp.staff_visible_attempt', '1');
    arriveWith('?error=login_required');

    renderCallback();

    expect(
      await screen.findByText('Sign-in was not completed. Please try again.')
    ).toBeInTheDocument();
    expect(startSignIn).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('shows the error screen rather than bouncing back to the workspace', async () => {
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', 'https://auth.example.test/workspaces');
    sessionStorage.setItem('ismp.pkce_prompt', 'none');
    // The hand-off already happened once for this tab.
    sessionStorage.setItem('ismp.workspace_forward', '1');
    arriveWith('?error=login_required');

    renderCallback();

    expect(
      await screen.findByText('Sign-in was not completed. Please try again.')
    ).toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('explains a missing workspace address instead of bouncing', async () => {
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', '');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
    sessionStorage.setItem('ismp.pkce_prompt', 'none');
    arriveWith('?error=login_required');

    renderCallback();

    expect(await screen.findByText(NO_WORKSPACE_MESSAGE)).toBeInTheDocument();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it('starts the role home before it navigates, so the page has no gap to fill', async () => {
    vi.mocked(finishSignIn).mockResolvedValue({ ...USER, role: 'Staff' });
    arriveWith('?code=one-time&state=st-1');

    renderCallback();

    expect(await screen.findByText('staff home')).toBeInTheDocument();
    expect(warmLanding).toHaveBeenCalledWith('/staff', 'Staff');
  });
});
