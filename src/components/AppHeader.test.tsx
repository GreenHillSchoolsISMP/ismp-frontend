import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import { AppHeader } from './AppHeader';
import { AppProviders } from '../context/AppProviders';
import { SideNavProvider } from './SideNav';
import { installApiMock } from '../test/apiMock';

function renderHeader(element: ReactElement) {
  return render(
    <MemoryRouter>
      <AppProviders>
        <SideNavProvider>{element}</SideNavProvider>
      </AppProviders>
    </MemoryRouter>
  );
}

describe('AppHeader', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it('delegates every page heading to the shared banner', () => {
    renderHeader(<AppHeader title="My tickets" subtitle="Everything you raised" />);

    const banner = screen.getByTestId('page-banner');
    expect(banner.tagName).toBe('HEADER');
    expect(
      within(banner).getByRole('heading', { level: 1, name: 'My tickets' })
    ).toBeInTheDocument();
    expect(within(banner).getByText('Everything you raised')).toBeInTheDocument();

    // No second, page-local header bar remains.
    expect(document.querySelector('.app-header')).toBeNull();
  });

  it('renders the same controls in the same order on every page', () => {
    renderHeader(<AppHeader title="Settings" />);

    const controls = screen.getByTestId('page-banner-controls');
    const children = Array.from(controls.children);
    const indexOf = (selector: string) =>
      children.findIndex((child) => child.matches(selector));

    // Notifications, then settings, then the app grid, then the menu, then
    // the avatar. The app grid is only drawn once there is a session.
    expect(children[0]).toHaveAttribute('data-testid', 'notifications-btn');
    expect(children[1]).toHaveAttribute('data-testid', 'settings-btn');
    const menuIndex = indexOf('.page-banner__menu');
    const accountIndex = indexOf('.app-header__account');
    expect(menuIndex).toBeGreaterThan(1);
    expect(accountIndex).toBeGreaterThan(menuIndex);
    if (indexOf('.app-switcher') !== -1) {
      expect(indexOf('.app-switcher')).toBe(menuIndex - 1);
    }
    expect(
      within(controls).getByRole('link', { name: 'Settings' })
    ).toHaveAttribute('href', '/settings');
  });

  it('keeps a bare row for headers inside a card', () => {
    renderHeader(
      <AppHeader plain hideBrand hideLeading showAvatar={false} />
    );

    const header = document.querySelector('.app-header') as HTMLElement;
    expect(header).not.toBeNull();
    expect(screen.queryByTestId('page-banner')).toBeNull();
    expect(within(header).queryAllByRole('button')).toHaveLength(0);
    expect(within(header).queryAllByRole('link')).toHaveLength(0);
    expect(header.querySelector('.staff-logo')).toBeNull();
    expect(within(header).queryByText('GreenHill Schools')).not.toBeInTheDocument();
  });

  it('keeps the brand in the bare row when it is not hidden', () => {
    renderHeader(<AppHeader plain />);

    const header = document.querySelector('.app-header') as HTMLElement;
    expect(header.querySelector('.app-header__logo')).not.toBeNull();
    expect(within(header).getByText('GreenHill Schools')).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Open navigation' })
    ).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Go back' })).toBeNull();
  });
});