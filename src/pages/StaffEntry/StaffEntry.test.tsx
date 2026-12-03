import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import StaffEntry from './StaffEntry';
import { fetchSession, isSsoEnabled, startSignIn } from '../../api/sso';

/*
 * The address bar cannot be observed in jsdom, so the two calls that would leave
 * the page are replaced. `dashboardPathForRole` stays real: which home a role
 * gets is exactly what these tests check.
 */
vi.mock('../../api/sso', async () => {
  const actual =
    await vi.importActual<typeof import('../../api/sso')>('../../api/sso');
  return {
    ...actual,
    fetchSession: vi.fn(),
    isSsoEnabled: vi.fn(() => true),
    startSignIn: vi.fn(),
  };
});

const STAFF = {
  id: 1,
  email: 'ada@greenhill.edu',
  name: 'Ada Lovelace',
  role: 'Administrator',
  is_staff: true,
  systems: ['ISMP'],
};

function CurrentPath() {
  const { pathname } = useLocation();
  return <p data-testid="current-path">{pathname}</p>;
}

const renderStaffEntry = () =>
  render(
    <MemoryRouter initialEntries={['/signin']}>
      <CurrentPath />
      <Routes>
        <Route path="/signin" element={<StaffEntry />} />
        <Route path="/staff" element={<p>staff home</p>} />
        <Route path="/officer" element={<p>officer home</p>} />
        <Route path="/dashboard" element={<p>department dashboard</p>} />
        <Route path="/admin" element={<p>admin dashboard</p>} />
      </Routes>
    </MemoryRouter>
  );

describe('StaffEntry', () => {
  beforeEach(() => {
    vi.mocked(isSsoEnabled).mockReturnValue(true);
    vi.mocked(startSignIn).mockResolvedValue();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('opens the role home for a browser that is already signed in', async () => {
    vi.mocked(fetchSession).mockResolvedValue({
      state: 'signed-in',
      user: STAFF,
    });

    renderStaffEntry();

    expect(await screen.findByText('admin dashboard')).toBeInTheDocument();
    // Replaced, so Back does not return to the staff entry.
    expect(screen.getByTestId('current-path')).toHaveTextContent('/admin');
    // Someone already signed in is not sent to auth at all.
    expect(startSignIn).not.toHaveBeenCalled();
  });

  it('asks auth quietly for a browser that is not signed in', async () => {
    vi.mocked(fetchSession).mockResolvedValue({ state: 'signed-out' });

    renderStaffEntry();

    await waitFor(() =>
      expect(startSignIn).toHaveBeenCalledWith({ quiet: true, staff: true })
    );
    // Nothing to read while the browser is handed over to auth.
    expect(screen.getByTestId('app-blank')).toBeInTheDocument();
    expect(screen.getByTestId('current-path')).toHaveTextContent('/signin');
  });

  it('explains a sign-in that could not be started', async () => {
    vi.mocked(fetchSession).mockResolvedValue({ state: 'signed-out' });
    vi.mocked(startSignIn).mockRejectedValue(
      new Error('ISMP sign-in is not configured. Contact your administrator.')
    );

    renderStaffEntry();

    expect(
      await screen.findByText(
        'ISMP sign-in is not configured. Contact your administrator.'
      )
    ).toBeInTheDocument();
    // A way forward rather than a blank page.
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
