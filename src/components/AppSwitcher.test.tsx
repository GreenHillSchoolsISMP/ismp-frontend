import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSwitcher } from './AppSwitcher';
import { UserContext, type UserContextValue } from '../context/UserContext';

const WORKSPACE = 'https://auth.example.test/workspaces';
const ACCOUNT = 'https://auth.example.test/profile';
const EMAIL = 'ama.mensah@greenhillacademy.ac.ug';

/**
 * The switcher reads the signed-in account from `UserContext`; the rest of that
 * value has nothing to do with the panel, so only the fields it uses are given
 * real values and the remainder is a throwaway cast.
 */
function renderSwitcher(overrides: Partial<UserContextValue> = {}) {
  const value = {
    isLoggedIn: true,
    systems: ['ISMP'],
    profile: {},
    dto: null,
    ...overrides,
  } as unknown as UserContextValue;

  return render(
    <UserContext.Provider value={value}>
      <AppSwitcher />
    </UserContext.Provider>
  );
}

/** A signed-in account whose email is known, so the chooser link can be checked. */
function renderSwitcherFor(
  email: string,
  systems: UserContextValue['systems'] = ['ISMP']
) {
  return renderSwitcher({
    systems,
    profile: { email } as UserContextValue['profile'],
  });
}

function openPanel() {
  fireEvent.click(screen.getByRole('button', { name: 'Open app switcher' }));
  return screen.getByRole('dialog', { name: 'GreenHill apps' });
}

/**
 * The short codes of the system tiles drawn, in panel order.
 *
 * The systems grid, not the links: the system this page already is has a tile
 * but no link, and the tools below the grid name themselves too.
 */
function drawnSystems(panel: HTMLElement): (string | undefined)[] {
  const grid = panel.querySelector('ul[aria-labelledby$="-systems"]');
  return Array.from(grid?.querySelectorAll('.app-switcher__name') ?? []).map(
    (node) => node.textContent?.trim()
  );
}

/** The Google app tiles drawn, in panel order. */
function drawnGoogleApps(panel: HTMLElement): (string | undefined)[] {
  const grid = panel.querySelector('ul[aria-labelledby$="-google"]');
  return Array.from(grid?.querySelectorAll('.app-switcher__name') ?? []).map(
    (node) => node.textContent?.trim()
  );
}

/** Google's account chooser for one app, as the switcher must build it. */
function chooserUrl(email: string, app: string): string {
  return (
    'https://accounts.google.com/AccountChooser' +
    `?Email=${encodeURIComponent(email)}&continue=${encodeURIComponent(app)}`
  );
}

describe('AppSwitcher', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', WORKSPACE);
    // Pinned so a developer's .env.local cannot change what these cases assert.
    vi.stubEnv('VITE_AUTH_LOGIN_URL', '');
    vi.stubEnv('VITE_AUTH_ACCOUNT_URL', '');
    vi.stubEnv('VITE_SHOW_GOOGLE_APPS', 'true');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('offers only the systems the session says this account may open', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS'] });
    const panel = openPanel();

    // PMS is there, EID is not: a tile the account may not use is never drawn.
    expect(within(panel).getByRole('link', { name: /Procurement/i })).toBeInTheDocument();
    expect(
      within(panel).queryByRole('link', { name: /Executive/i })
    ).not.toBeInTheDocument();
  });

  it('draws PMS, EID and ISMP when the session lists the short codes', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS', 'EID'] });
    const panel = openPanel();

    expect(drawnSystems(panel)).toEqual(['ISMP', 'PMS', 'EID']);
  });

  it('accepts the full names Auth uses for the same systems', () => {
    renderSwitcher({
      systems: [
        'Incident & Service Management Platform',
        'Procurement Management System',
        'Executive Intelligence Dashboard',
      ],
    });
    const panel = openPanel();

    // Auth sends a system's name, which has been a full name and a short code.
    expect(drawnSystems(panel)).toEqual(['ISMP', 'PMS', 'EID']);
  });

  it('ignores letter case and stray spaces in the names Auth sends', () => {
    renderSwitcher({
      systems: ['  ismp ', 'pMs', ' Executive   Intelligence Dashboard '],
    });
    const panel = openPanel();

    expect(drawnSystems(panel)).toEqual(['ISMP', 'PMS', 'EID']);
  });

  it('keeps ISMP and adds only the systems the session lists', () => {
    renderSwitcher({ systems: ['PMS'] });
    const panel = openPanel();

    // This page is ISMP whatever the session says; PMS joins it, EID does not.
    expect(drawnSystems(panel)).toEqual(['ISMP', 'PMS']);
  });

  it('names the current system and does not let it be clicked', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS', 'EID'] });
    const panel = openPanel();

    const current = within(panel)
      .getByText(/^you.re here$/i)
      .closest('.app-switcher__tile') as HTMLElement;
    expect(current).toHaveAttribute('aria-current', 'page');
    // The current system is named, not linked: clicking it would reload ISMP.
    expect(current.tagName).not.toBe('A');
    expect(
      within(panel).queryByRole('link', { name: /Incident & Service/i })
    ).not.toBeInTheDocument();
  });

  it('always offers the workspace, marked so it does not jump on', () => {
    renderSwitcher({ systems: ['ISMP', 'EID'] });
    const panel = openPanel();

    const workspace = within(panel).getByRole('link', {
      name: /GreenHill Workspace/i,
    });
    // `pick=1` says the workspace was opened on purpose: it must show the
    // tiles rather than send the account back to its last system.
    expect(workspace).toHaveAttribute('href', `${WORKSPACE}?pick=1`);
  });

  it('shows systems, then Google apps, then tools, in that order', () => {
    renderSwitcherFor(EMAIL, ['ISMP', 'PMS', 'EID']);
    const panel = openPanel();

    const headings = within(panel)
      .getAllByRole('heading')
      .map((heading) => heading.textContent);

    expect(headings).toEqual(['GreenHill Systems', 'School Google Apps', 'Tools']);
  });

  it('offers exactly Email and Calendar, in that order', () => {
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    expect(drawnGoogleApps(panel)).toEqual(['Email', 'Calendar']);
    // Each is drawn in its own app's colour rather than one shared tint.
    expect(panel.querySelector('.app-switcher__glyph--mail')).not.toBeNull();
    expect(panel.querySelector('.app-switcher__glyph--calendar')).not.toBeNull();
  });

  it('marks only the system this page already is', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS', 'EID'] });
    const panel = openPanel();

    const markers = within(panel).getAllByText(/^you.re here$/i);
    expect(markers).toHaveLength(1);
    expect(markers[0].closest('.app-switcher__tile')).toHaveTextContent('ISMP');
  });

  it('opens each Google app in a new tab through the account chooser', () => {
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    // Both values are escaped: the `@` in the address and the `:` and `/` in
    // the app address must not change the meaning of the query.
    expect(encodeURIComponent(EMAIL)).toBe('ama.mensah%40greenhillacademy.ac.ug');
    expect(encodeURIComponent('https://mail.google.com/mail/')).toBe(
      'https%3A%2F%2Fmail.google.com%2Fmail%2F'
    );

    const expected: [RegExp, string][] = [
      [/^Email$/, chooserUrl(EMAIL, 'https://mail.google.com/mail/')],
      [/^Calendar$/, chooserUrl(EMAIL, 'https://calendar.google.com/calendar/')],
    ];

    for (const [name, href] of expected) {
      const link = within(panel).getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      // A new tab, and no way back into this window through `window.opener`.
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });

  it('spells out the chooser address for each app', () => {
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    // Written out, so a change to the chooser address cannot pass unnoticed.
    expect(within(panel).getByRole('link', { name: /^Email$/ })).toHaveAttribute(
      'href',
      'https://accounts.google.com/AccountChooser' +
        '?Email=ama.mensah%40greenhillacademy.ac.ug' +
        '&continue=https%3A%2F%2Fmail.google.com%2Fmail%2F'
    );
    expect(
      within(panel).getByRole('link', { name: /^Calendar$/ })
    ).toHaveAttribute(
      'href',
      'https://accounts.google.com/AccountChooser' +
        '?Email=ama.mensah%40greenhillacademy.ac.ug' +
        '&continue=https%3A%2F%2Fcalendar.google.com%2Fcalendar%2F'
    );
  });

  it('gives each signed-in account its own links', () => {
    const other = 'otieno.juma@greenhillacademy.ac.ug';

    renderSwitcherFor(EMAIL);
    let panel = openPanel();
    const mine = within(panel)
      .getByRole('link', { name: /^Email$/ })
      .getAttribute('href');
    expect(mine).toBe(chooserUrl(EMAIL, 'https://mail.google.com/mail/'));

    // A second account in a fresh panel: nothing is cached between them.
    cleanup();
    renderSwitcherFor(other);
    panel = openPanel();
    const theirs = within(panel)
      .getByRole('link', { name: /^Email$/ })
      .getAttribute('href');
    expect(theirs).toBe(chooserUrl(other, 'https://mail.google.com/mail/'));
    expect(theirs).not.toBe(mine);
    expect(
      within(panel).getByRole('link', { name: /^Calendar$/ })
    ).toHaveAttribute(
      'href',
      chooserUrl(other, 'https://calendar.google.com/calendar/')
    );
  });

  it('offers the Google apps to any address, a personal one included', () => {
    const personal = 'someone@gmail.com';
    renderSwitcherFor(personal);
    const panel = openPanel();

    // No domain test: an address outside the school is still an address.
    expect(drawnGoogleApps(panel)).toEqual(['Email', 'Calendar']);
    expect(within(panel).getByRole('link', { name: /^Email$/ })).toHaveAttribute(
      'href',
      chooserUrl(personal, 'https://mail.google.com/mail/')
    );
  });

  it('hides the Google apps when the deployment turns them off', () => {
    vi.stubEnv('VITE_SHOW_GOOGLE_APPS', 'false');
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    expect(
      within(panel).queryByRole('heading', { name: /^School Google Apps$/ })
    ).not.toBeInTheDocument();
    expect(drawnGoogleApps(panel)).toEqual([]);
    // The rest of the switcher is untouched.
    expect(within(panel).getByText(/GreenHill Systems/i)).toBeInTheDocument();
    expect(
      within(panel).getByRole('link', { name: /Report an issue/i })
    ).toBeInTheDocument();
  });

  it('offers no Google app when the session carries no address', () => {
    renderSwitcher({ systems: ['ISMP'] });
    const panel = openPanel();

    // Without an address the chooser cannot be aimed at this account.
    expect(
      within(panel).queryByRole('heading', { name: /^School Google Apps$/ })
    ).not.toBeInTheDocument();
    expect(drawnGoogleApps(panel)).toEqual([]);
  });

  it('never offers Drive, Meet or Classroom', () => {
    renderSwitcherFor(EMAIL, ['ISMP', 'PMS', 'EID']);
    const panel = openPanel();

    for (const gone of [/^Drive$/, /^Meet$/, /^Classroom$/]) {
      expect(within(panel).queryByRole('link', { name: gone })).not.toBeInTheDocument();
    }
    // Nor can they reach the grid through a tile caption or a link address.
    expect(panel.textContent).not.toMatch(/Drive|Meet|Classroom/);
    for (const link of within(panel).getAllByRole('link')) {
      expect(link.getAttribute('href')).not.toMatch(
        /drive\.google|meet\.google|classroom\.google/
      );
    }
  });

  it('sends My Account to the auth account page in this tab', () => {
    vi.stubEnv('VITE_AUTH_ACCOUNT_URL', ACCOUNT);
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    const account = within(panel).getByRole('link', { name: /My Account/i });
    expect(account).toHaveAttribute('href', ACCOUNT);
    expect(account).not.toHaveAttribute('target');
    expect(
      within(panel).getByRole('link', { name: /Report an issue/i })
    ).toHaveAttribute('href', '/report');
  });

  it('builds My Account from the auth front end when no account URL is set', () => {
    vi.stubEnv('VITE_AUTH_LOGIN_URL', 'https://auth.example.test/');
    renderSwitcherFor(EMAIL);
    const panel = openPanel();

    expect(
      within(panel).getByRole('link', { name: /My Account/i })
    ).toHaveAttribute('href', ACCOUNT);
  });

  it('always names this system, then the remaining tools, when the session lists no systems', () => {
    renderSwitcher({ systems: [] });
    const panel = openPanel();

    // No account page in this deployment and no address for the Google apps:
    // the systems grid still stands, with ISMP alone in it.
    expect(drawnSystems(panel)).toEqual(['ISMP']);
    expect(
      within(panel)
        .getAllByRole('heading')
        .map((heading) => heading.textContent)
    ).toEqual(['GreenHill Systems', 'Tools']);
    expect(
      within(panel)
        .getAllByRole('link')
        .map((link) => link.textContent?.trim())
    ).toEqual(['Report an issue', 'GreenHill Workspace']);
  });

  it('marks ISMP as here even when Auth lists nothing at all', () => {
    renderSwitcher({ systems: [] });
    const panel = openPanel();

    const current = within(panel)
      .getByText(/^you.re here$/i)
      .closest('.app-switcher__tile') as HTMLElement;
    expect(current).toHaveTextContent('ISMP');
    expect(current).toHaveAttribute('aria-current', 'page');
    // And nothing else is invented beside it.
    expect(panel.querySelector('ul[aria-labelledby$="-systems"] a')).toBeNull();
  });

  it('is not drawn at all without a session', () => {
    renderSwitcher({ isLoggedIn: false });

    expect(
      screen.queryByRole('button', { name: 'Open app switcher' })
    ).not.toBeInTheDocument();
  });

  it('closes on Escape and hands the focus back to its button', () => {
    renderSwitcher();
    openPanel();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(
      screen.queryByRole('dialog', { name: 'GreenHill apps' })
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Open app switcher' })
    ).toHaveFocus();
  });

  it('closes when the pointer goes down outside it', () => {
    renderSwitcher();
    openPanel();

    fireEvent.mouseDown(document.body);

    expect(
      screen.queryByRole('dialog', { name: 'GreenHill apps' })
    ).not.toBeInTheDocument();
  });

  it('closes when an item in it is chosen', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS', 'EID'] });
    const panel = openPanel();

    const pms = within(panel).getByRole('link', { name: /PMS/ });
    // The link still navigates; the panel simply stops being in the way.
    fireEvent.click(pms);

    expect(
      screen.queryByRole('dialog', { name: 'GreenHill apps' })
    ).not.toBeInTheDocument();
  });

  it('keeps the keyboard inside the panel while it is open', () => {
    renderSwitcher({ systems: ['ISMP', 'PMS', 'EID'] });
    const panel = openPanel();

    const links = within(panel).getAllByRole('link');
    const last = links[links.length - 1];
    last.focus();
    fireEvent.keyDown(document, { key: 'Tab' });

    expect(links[0]).toHaveFocus();

    links[0].focus();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });

    expect(last).toHaveFocus();
  });
});
