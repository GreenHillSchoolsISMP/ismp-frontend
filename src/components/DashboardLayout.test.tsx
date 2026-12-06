import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { DashboardLayout } from './DashboardLayout';
import { SideNavProvider } from './SideNav';

const renderLayout = (subtitle?: string, onSearch?: (value: string) => void) =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AppProviders>
        <RoleProvider role="Department Supervisor">
          <SideNavProvider>
            <DashboardLayout title="Dashboard" subtitle={subtitle} onSearch={onSearch}>
              <p>content</p>
            </DashboardLayout>
          </SideNavProvider>
        </RoleProvider>
      </AppProviders>
    </MemoryRouter>
  );

const sharedDrawer = () => document.getElementById('side-nav') as HTMLElement;

describe('DashboardLayout', () => {
  beforeEach(() => {
    installApiMock();
    // The banner only carries the app grid and the account menu for a session.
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
              email: 'grace@greenhill.edu',
              name: 'Grace Nabwire',
              role: 'Department Supervisor',
              is_staff: true,
              authorized_systems: ['ISMP', 'PMS', 'EID'],
            },
          }),
        } as Response)
      )
    );
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  it('keeps its own banner and content but draws no second sidebar', () => {
    renderLayout();

    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(document.getElementById('gh-sidebar')).toBeNull();
    expect(document.querySelector('.gh-sidebar')).toBeNull();
  });

  it('shows exactly one navigation: the shared side navigation', () => {
    renderLayout();

    const navs = screen.getAllByRole('navigation', { name: 'Sections' });
    expect(navs).toHaveLength(1);
    expect(sharedDrawer()).toContainElement(navs[0]);
  });

  it('opens and closes the shared drawer from the banner menu button', async () => {
    renderLayout();
    // The full controls row only appears once the session is known.
    await screen.findByRole('button', { name: 'Open app switcher' });

    const button = screen.getByTestId('nav-menu-btn');
    const controls = screen.getByTestId('page-banner-controls');
    expect(button).toHaveAttribute('aria-controls', 'side-nav');
    expect(Array.from(controls.children).indexOf(button)).toBe(3);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAttribute('aria-label', 'Open navigation');

    fireEvent.click(button);
    expect(sharedDrawer()).toHaveClass('is-open');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAttribute('aria-label', 'Close navigation');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(sharedDrawer()).not.toHaveClass('is-open');
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });

  it('shows the signed-in user in the banner instead of a placeholder person', async () => {
    renderLayout();
    const banner = screen.getByTestId('page-banner');

    await waitFor(() =>
      expect(within(banner).getByText('Grace Nabwire')).toBeInTheDocument()
    );

    expect(within(banner).getByText('Department Supervisor')).toBeInTheDocument();
    expect(within(banner).getByText('GN')).toBeInTheDocument();
    expect(banner).not.toHaveTextContent('Campus Lead');
    expect(banner).not.toHaveTextContent('Tier 2 Dispatcher');
  });

  it('writes the page subtitle on one clamped line', () => {
    renderLayout('Every ticket, newest first.');

    const subtitle = screen.getByText('Every ticket, newest first.');
    expect(subtitle).toHaveClass('page-banner__subtitle');
  });

  it('keeps the page search below the banner, at full width', () => {
    renderLayout(undefined, () => {});

    const search = screen.getByTestId('global-search');
    const banner = screen.getByTestId('page-banner');
    expect(banner).not.toContainElement(search);
    expect(search.parentElement).toHaveClass('gh-banner-search');
  });

  it('omits the signed-in user panel and help card from the shared sidebar', () => {
    renderLayout();

    const sidebar = within(sharedDrawer());
    expect(sidebar.queryByTestId('side-nav-user-name')).not.toBeInTheDocument();
    expect(
      sidebar.queryByRole('button', { name: 'Account options' })
    ).not.toBeInTheDocument();
    expect(sidebar.queryByText('Need a hand?')).not.toBeInTheDocument();
    expect(sidebar.queryByText('Browse help & FAQs')).not.toBeInTheDocument();
  });
});