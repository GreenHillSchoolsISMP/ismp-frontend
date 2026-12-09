import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AccountMenu } from './AccountMenu';
import { UserContext, type UserContextValue } from '../context/UserContext';

/** `useSignOut` is replaced so the menu can be checked without a network round trip. */
const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }));

vi.mock('../hooks/useSignOut', () => ({
  useSignOut: () => ({ signOut, signingOut: false, error: '' }),
}));

const ACCOUNT = 'https://auth.example.test/profile';
const PHOTO = 'https://auth.example.test/media/avatars/4.png?v=2';

/** An account whose photo auth has for it. */
const PROFILE_WITH_PHOTO = {
  fullName: 'Ama Mensah',
  email: 'ama.mensah@greenhillacademy.ac.ug',
  role: 'Teacher',
  campus: 'Main Campus',
  avatar: PHOTO,
} as UserContextValue['profile'];

function renderMenu(overrides: Partial<UserContextValue> = {}) {
  const value = {
    isLoggedIn: true,
    initials: 'AM',
    profile: {
      fullName: 'Ama Mensah',
      email: 'ama.mensah@greenhillacademy.ac.ug',
      role: 'Teacher',
      campus: 'Main Campus',
    },
    dto: null,
    ...overrides,
  } as unknown as UserContextValue;

  return render(
    <UserContext.Provider value={value}>
      <AccountMenu />
    </UserContext.Provider>
  );
}

function openMenu() {
  fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }));
  return screen.getByRole('dialog', { name: 'Your account' });
}

describe('AccountMenu', () => {
  beforeEach(() => {
    signOut.mockReset();
    signOut.mockResolvedValue(undefined);
    vi.stubEnv('VITE_AUTH_ACCOUNT_URL', ACCOUNT);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('names the signed-in account, its role and its campus', () => {
    renderMenu();
    const panel = openMenu();

    const text = panel.textContent ?? '';
    expect(text).toContain('Ama Mensah');
    expect(text).toContain('ama.mensah@greenhillacademy.ac.ug');
    expect(text).toContain('Teacher');
    expect(text).toContain('Main Campus');
  });

  it('leaves out a fact the session does not carry', () => {
    renderMenu({
      profile: {
        fullName: 'Ama Mensah',
        email: 'ama.mensah@greenhillacademy.ac.ug',
        role: '',
        campus: '',
      } as UserContextValue['profile'],
    });
    const panel = openMenu();

    expect(panel.querySelector('.account-menu__role')).toBeNull();
    expect(panel.querySelector('.account-menu__campus')).toBeNull();
    expect(panel.textContent ?? '').toContain('Ama Mensah');
  });

  it('links to the GreenHill account page', () => {
    renderMenu();
    const panel = openMenu();

    expect(
      within(panel).getByRole('link', { name: /Manage your GreenHill Account/i })
    ).toHaveAttribute('href', ACCOUNT);
  });

  it('signs out through the one sign-out flow when the button is pressed', () => {
    renderMenu();
    const panel = openMenu();

    fireEvent.click(
      within(panel).getByRole('button', { name: /Sign out/i })
    );

    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('draws the photo auth sent, in the header and the menu', () => {
    renderMenu({ profile: PROFILE_WITH_PHOTO });

    expect(
      document.querySelector('.app-header__avatar img')
    ).toHaveAttribute('src', PHOTO);

    const panel = openMenu();
    expect(panel.querySelector(`img[src="${PHOTO}"]`)).toBeInTheDocument();
  });

  it('falls back to the initials when the photo fails to load', () => {
    renderMenu({ profile: PROFILE_WITH_PHOTO });

    const photo = document.querySelector('.app-header__avatar img');
    expect(photo).toBeInTheDocument();
    fireEvent.error(photo as Element);

    expect(document.querySelector('.app-header__avatar img')).toBeNull();
    expect(document.querySelector('.app-header__initials')).toHaveTextContent('AM');

    // The panel draws the same photo, so it falls back with it.
    const panel = openMenu();
    expect(panel.querySelector('img')).toBeNull();
    expect(panel.querySelector('.account-menu__avatar')).toHaveTextContent('AM');
  });

  it('closes on Escape and on a click outside it', () => {
    renderMenu();
    openMenu();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Your account' })).not.toBeInTheDocument();

    openMenu();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog', { name: 'Your account' })).not.toBeInTheDocument();
  });

  it('shows a plain mark, not a menu, without a session', () => {
    renderMenu({ isLoggedIn: false });

    expect(
      screen.queryByRole('button', { name: 'Open account menu' })
    ).not.toBeInTheDocument();
    expect(document.querySelector('.app-header__account')).toBeInTheDocument();
  });
});
