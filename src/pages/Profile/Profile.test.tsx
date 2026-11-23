import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { FIXTURES, installApiMock } from '../../test/apiMock';
import { Profile } from './Profile';

/** What the central auth service reports for the signed-in user. */
const AUTH_USER = {
  email: 'amina.nakato@greenhill.edu',
  name: 'Amina Nakato',
  role: 'Teacher',
  authorized_systems: ['Incident Service Management'],
};

/** The profile the ISMP backend returns for that same user. */
const BACKEND_PROFILE = {
  ...FIXTURES.profile,
  full_name: 'Amina Nakato',
  username: 'amina.nakato',
  email: 'amina.nakato@greenhill.edu',
  phone: '+256 77 123 4567',
  role: 'Teacher',
  bio: 'Handles admissions.',
  campus_name: 'Greenhill International',
  department_name: 'ICT',
};

/**
 * The suite runs with sign-in (VITE_SSO_ENABLED) off, so who is signed in comes
 * from the auth service. Only `fetch` talks to it; everything else is mocked.
 */
function signInAs(user: typeof AUTH_USER = AUTH_USER) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ authenticated: true, user }),
    }))
  );
}

/** `/auth/me/` is down or blocked: the browser cannot reach the auth service. */
function authUnreachable() {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => {
      throw new Error('auth service offline');
    })
  );
}

function renderProfile() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <Profile />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('Profile — signed-in user', () => {
  beforeEach(() => {
    signInAs();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
  });

  it('shows the user the backend returns, not hard-coded values', async () => {
    installApiMock({ profile: BACKEND_PROFILE });

    renderProfile();

    // The About text only exists on the backend payload, so this proves it loaded.
    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', { name: 'Amina Nakato' })
    ).toBeInTheDocument();
    expect(
      screen.getByTitle('amina.nakato@greenhill.edu')
    ).toHaveTextContent('amina.nakato@greenhill.edu');

    expect(screen.getByLabelText('Full name')).toHaveValue('Amina Nakato');
    expect(screen.getByLabelText('Username')).toHaveValue('amina.nakato');
    expect(screen.getByLabelText('Email')).toHaveValue(
      'amina.nakato@greenhill.edu'
    );
    expect(screen.getByLabelText('Phone')).toHaveValue('+256 77 123 4567');
    expect(screen.getByLabelText('Campus')).toHaveValue(
      'Greenhill International'
    );
    expect(screen.getByLabelText('Department')).toHaveValue('ICT');
    expect(screen.getByLabelText('Role')).toHaveValue('Teacher');
    expect(screen.getByLabelText('About')).toHaveValue('Handles admissions.');
  });

  it('shows campus, department and role read-only, with no dropdown', async () => {
    installApiMock({ profile: BACKEND_PROFILE });

    renderProfile();

    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();

    for (const [label, value] of [
      ['Campus', 'Greenhill International'],
      ['Department', 'ICT'],
      ['Role', 'Teacher'],
    ] as const) {
      expect(screen.queryByRole('combobox', { name: label })).toBeNull();
      const field = screen.getByLabelText(label);
      expect(field.tagName).toBe('INPUT');
      expect(field).toHaveValue(value);
      expect(field).toHaveAttribute('readonly');
      expect(field).toHaveAttribute('aria-readonly', 'true');
    }

    // Nothing on the form is a dropdown any more.
    expect(document.querySelectorAll('select')).toHaveLength(0);
  });

  it('no longer shows the Active devices card', async () => {
    installApiMock({ profile: BACKEND_PROFILE });

    renderProfile();

    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();

    expect(screen.queryByText('Active devices')).toBeNull();
    expect(document.querySelector('.profile-sessions')).toBeNull();
    expect(document.querySelector('.profile-devices')).toBeNull();
    // The rest of the profile is still there.
    expect(screen.getByLabelText('Full name')).toHaveValue('Amina Nakato');
  });

  it('never falls back to the old hard-coded placeholder details', async () => {
    installApiMock({ profile: BACKEND_PROFILE });

    renderProfile();

    expect(
      await screen.findByDisplayValue('+256 77 123 4567')
    ).toBeInTheDocument();
    expect(screen.queryByDisplayValue('+256 72 000 0000')).toBeNull();
    expect(
      screen.queryByDisplayValue('Front office coordinator at GreenHill Schools.')
    ).toBeNull();
    expect(screen.getByLabelText('Campus')).toHaveValue(
      'Greenhill International'
    );
  });

  it('leaves fields the backend does not provide empty, with their placeholder', async () => {
    installApiMock({
      profile: {
        ...BACKEND_PROFILE,
        phone: '',
        campus_name: '',
        campus: null,
        department_name: '',
        department: null,
      },
    });

    renderProfile();

    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();

    const phone = screen.getByLabelText('Phone');
    expect(phone).toHaveValue('');
    expect(phone).toHaveAttribute('placeholder', '+256 ...');

    const about = screen.getByLabelText('About');
    expect(about).toHaveValue('Handles admissions.');

    // No value from the backend means no value on the page, never the first
    // catalogue entry, and it keeps its placeholder.
    expect(screen.getByLabelText('Campus')).toHaveValue('');
    expect(screen.getByLabelText('Campus')).toHaveAttribute(
      'placeholder',
      'Not provided'
    );
    expect(screen.getByLabelText('Department')).toHaveValue('');
  });

  it('shows a loading state while the profile is being loaded', () => {
    installApiMock();

    renderProfile();

    expect(screen.getByText('Loading your profile…')).toBeInTheDocument();
  });

  it('shows a short error with Try again when the profile fails, and retries', async () => {
    installApiMock({ failWith: { '/profile/': 500 } });

    renderProfile();

    expect(
      await screen.findByText('Could not load your profile.')
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Full name')).toBeNull();

    // The backend comes back, then the user retries.
    vi.restoreAllMocks();
    signInAs();
    installApiMock({ profile: BACKEND_PROFILE });
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));

    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();
    expect(screen.queryByText('Could not load your profile.')).toBeNull();
  });

  it('shows an error with Try again when /auth/me/ cannot be reached', async () => {
    authUnreachable();
    installApiMock({ profile: BACKEND_PROFILE });

    renderProfile();

    expect(
      await screen.findByText('Could not confirm who is signed in.')
    ).toBeInTheDocument();
    // The shared demo user the backend serves without auth is never shown.
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.queryByDisplayValue('+256 72 000 0000')).toBeNull();

    // Auth answers on the retry, and the real profile appears.
    vi.unstubAllGlobals();
    signInAs();
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));

    expect(
      await screen.findByDisplayValue('Handles admissions.')
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Could not confirm who is signed in.')
    ).toBeNull();
  });

  it('never mixes the auth identity with a profile for another account', async () => {
    // Auth says Amina Nakato; the backend answers with its demo user instead
    // (what GET /profile/ does when ISMP auth is not enforced).
    installApiMock({ profile: FIXTURES.profile });

    renderProfile();

    expect(
      await screen.findByText('This profile belongs to a different account.')
    ).toBeInTheDocument();

    // Neither identity is shown, so nothing is blended.
    expect(screen.queryByLabelText('Full name')).toBeNull();
    expect(screen.queryByText('amina.nakato@greenhill.edu')).toBeNull();
    expect(screen.queryByText('grace.nabwire@greenhill.edu')).toBeNull();
    expect(screen.queryByDisplayValue('+256 72 000 0000')).toBeNull();
    expect(
      screen.queryByDisplayValue('Front office coordinator at GreenHill Schools.')
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /Try again/i })
    ).toBeInTheDocument();
  });
});
