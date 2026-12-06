import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppSwitcher } from './AppSwitcher';
import { AccountMenu } from './AccountMenu';
import { NotificationsBell } from './NotificationsBell';
import { UserContext, type UserContextValue } from '../context/UserContext';

/** `useSignOut` is replaced so the account menu can open without a round trip. */
const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }));

vi.mock('../hooks/useSignOut', () => ({
  useSignOut: () => ({ signOut, signingOut: false, error: '' }),
}));

const EMAIL = 'ama.mensah@greenhillacademy.ac.ug';

/**
 * The three header panels, each inside the header band that used to clip them.
 * The band sets `overflow: hidden`, so a panel left as its child is cut off on
 * a phone; every case here fails if the panel is not moved out of it.
 */
function renderHeader() {
  const value = {
    isLoggedIn: true,
    initials: 'AM',
    systems: ['ISMP', 'PMS', 'EID'],
    profile: { fullName: 'Ama Mensah', email: EMAIL, role: 'Teacher' },
    dto: null,
  } as unknown as UserContextValue;

  return render(
    <MemoryRouter>
      <UserContext.Provider value={value}>
        <header className="app-header app-header--band" data-testid="band">
          <AppSwitcher />
          <AccountMenu />
          <NotificationsBell />
        </header>
      </UserContext.Provider>
    </MemoryRouter>
  );
}

function openApps(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Open app switcher' }));
  return screen.getByRole('dialog', { name: 'GreenHill apps' });
}

function openAccount(): HTMLElement {
  fireEvent.click(screen.getByRole('button', { name: 'Open account menu' }));
  return screen.getByRole('dialog', { name: 'Your account' });
}

/** The page scroll the lock remembers, as a phone would have it. */
function setScroll(y: number) {
  Object.defineProperty(window, 'scrollY', {
    value: y,
    configurable: true,
    writable: true,
  });
}

/** Puts the browser in the phone layout, where the panels become sheets. */
function usePhoneLayout() {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({
    matches: true,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

describe('header panels', () => {
  beforeEach(() => {
    signOut.mockReset();
    signOut.mockResolvedValue(undefined);
    vi.stubEnv('VITE_SHOW_GOOGLE_APPS', 'true');
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', '');
    vi.stubEnv('VITE_AUTH_ACCOUNT_URL', '');
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    setScroll(0);
    document.body.removeAttribute('style');
  });

  it.each([
    ['the app grid', openApps, 'GreenHill apps'],
    ['the account menu', openAccount, 'Your account'],
  ])('draws %s in the page body, not in the banner it opens from', (_name, open, label) => {
    renderHeader();
    const band = screen.getByTestId('band');

    const panel = open();

    // Out of the band entirely: nothing is left to clip or contain it.
    expect(band).not.toContainElement(panel);
    expect(panel.closest('.app-header')).toBeNull();
    expect(document.body).toContainElement(panel);
    expect(panel).toHaveAttribute('role', 'dialog');
    expect(panel).toHaveAttribute('aria-label', label);
  });

  it('draws the notifications panel in the page body too', () => {
    renderHeader();
    const band = screen.getByTestId('band');

    fireEvent.click(screen.getByTestId('notifications-btn'));

    const panel = screen.getByRole('dialog', { name: 'Notifications' });
    expect(band).not.toContainElement(panel);
    expect(document.body).toContainElement(panel);
  });

  it('dims the page behind the panel and closes when the backdrop is tapped', () => {
    renderHeader();
    openApps();

    const backdrop = document.querySelector('.header-panel__backdrop');
    expect(backdrop).toBeInTheDocument();

    fireEvent.mouseDown(backdrop as HTMLElement);

    expect(
      screen.queryByRole('dialog', { name: 'GreenHill apps' })
    ).not.toBeInTheDocument();
    expect(document.querySelector('.header-panel__backdrop')).toBeNull();
  });

  it('closes the notifications panel on Escape', () => {
    renderHeader();
    fireEvent.click(screen.getByTestId('notifications-btn'));

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(
      screen.queryByRole('dialog', { name: 'Notifications' })
    ).not.toBeInTheDocument();
  });

  it('freezes the page behind the panel and puts it back where it was', () => {
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    setScroll(420);
    renderHeader();

    openApps();

    // Fixed at the offset it was read at: iOS Safari still scrolls the page
    // under an overlay that is only `overflow: hidden`.
    expect(document.body.style.position).toBe('fixed');
    expect(document.body.style.top).toBe('-420px');
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(document.body.style.position).toBe('');
    expect(document.body.style.top).toBe('');
    expect(document.body.style.overflow).toBe('');
    expect(scrollTo).toHaveBeenCalledWith(0, 420);
  });

  it('keeps the page frozen while one panel replaces another', () => {
    renderHeader();
    openApps();
    openAccount();

    // The first panel closed, but the page must stay frozen for the second.
    expect(document.body.style.position).toBe('fixed');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.body.style.position).toBe('');
  });

  it('opens one panel at a time', () => {
    renderHeader();
    openApps();
    expect(
      screen.getByRole('dialog', { name: 'GreenHill apps' })
    ).toBeInTheDocument();

    openAccount();

    expect(screen.queryByRole('dialog', { name: 'GreenHill apps' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Your account' })).toBeInTheDocument();
  });

  it('moves the focus into the panel and hands it back to its button', () => {
    renderHeader();

    const panel = openApps();
    expect(panel.contains(document.activeElement)).toBe(true);

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.getByRole('button', { name: 'Open app switcher' })).toHaveFocus();
  });

  it('hands the focus back to the account button when its menu closes', () => {
    renderHeader();
    openAccount();

    fireEvent.mouseDown(document.body);

    expect(screen.getByRole('button', { name: 'Open account menu' })).toHaveFocus();
  });

  it('turns into a sheet with a header row and a close button on a phone', () => {
    const restore = usePhoneLayout();
    try {
      renderHeader();
      const panel = openApps();

      expect(panel).toHaveClass('header-panel--sheet');
      expect(
        within(panel).getByText('GreenHill apps', { selector: '.header-panel__title' })
      ).toBeInTheDocument();

      fireEvent.click(within(panel).getByRole('button', { name: 'Close' }));

      expect(
        screen.queryByRole('dialog', { name: 'GreenHill apps' })
      ).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });
});
