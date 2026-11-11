import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SideNavAccountMenu } from './SideNavAccountMenu';

const signOut = vi.fn(async () => {});

vi.mock('../hooks/useSignOut', () => ({
  useSignOut: () => ({ signOut, signingOut: false, error: '' }),
}));

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="pathname">{location.pathname}</p>;
}

function renderMenu(onNavigate = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/staff/home']}>
      <SideNavAccountMenu onNavigate={onNavigate} />
      <Routes>
        <Route path="*" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>
  );
  return onNavigate;
}

const trigger = () =>
  screen.getByRole('button', { name: 'Account options' });

describe('SideNavAccountMenu', () => {
  beforeEach(() => {
    signOut.mockClear();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it('opens one menu with Profile, Settings and Sign out', async () => {
    const user = userEvent.setup();
    renderMenu();

    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();

    await user.click(trigger());

    expect(trigger()).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu', { name: 'Account' });
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent?.trim())
    ).toEqual(['Profile', 'Settings', 'Sign out']);
  });

  it('goes to Profile and closes the menu', async () => {
    const user = userEvent.setup();
    const onNavigate = renderMenu();

    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Profile' }));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/profile');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(onNavigate).toHaveBeenCalledTimes(1);
    expect(trigger()).toHaveFocus();
  });

  it('goes to Settings and closes the menu', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Settings' }));

    expect(screen.getByTestId('pathname')).toHaveTextContent('/settings');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes on Escape and gives focus back to the button', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(trigger());
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger()).toHaveAttribute('aria-expanded', 'false');
    expect(trigger()).toHaveFocus();
  });

  it('closes on a click outside the menu', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(trigger());
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(document.body);

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('signs out through the one sign-out flow', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(trigger());
    await user.click(screen.getByRole('menuitem', { name: 'Sign out' }));

    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
