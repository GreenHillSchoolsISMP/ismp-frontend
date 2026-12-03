import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppSwitcher } from './AppSwitcher';
import { UserContext, type UserContextValue } from '../context/UserContext';

const WORKSPACE = 'https://auth.example.test/workspaces';

/**
 * The switcher reads the signed-in account from `UserContext`; the rest of that
 * value has nothing to do with the panel, so only the fields it uses are given
 * real values and the remainder is a throwaway cast.
 */
function renderSwitcher(
  overrides: Partial<Pick<UserContextValue, 'isLoggedIn' | 'systems'>> = {}
) {
  const value = {
    isLoggedIn: true,
    systems: ['ISMP'],
    ...overrides,
  } as unknown as UserContextValue;

  return render(
    <UserContext.Provider value={value}>
      <AppSwitcher />
    </UserContext.Provider>
  );
}

function openPanel() {
  fireEvent.click(screen.getByRole('button', { name: 'Open app switcher' }));
  return screen.getByRole('dialog', { name: 'GreenHill apps' });
}

describe('AppSwitcher', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_AUTH_WORKSPACE_URL', WORKSPACE);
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

  it('offers only the workspace when the session lists no systems', () => {
    renderSwitcher({ systems: [] });
    const panel = openPanel();

    expect(within(panel).queryAllByRole('link')).toHaveLength(1);
    expect(
      within(panel).getByRole('link', { name: /GreenHill Workspace/i })
    ).toBeInTheDocument();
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
