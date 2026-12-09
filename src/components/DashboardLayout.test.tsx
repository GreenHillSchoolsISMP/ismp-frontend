import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { DashboardLayout } from './DashboardLayout';
import { SideNavProvider } from './SideNav';

const renderLayout = (onSearch?: (value: string) => void) =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AppProviders>
        <RoleProvider role="Department Supervisor">
          <SideNavProvider>
            <DashboardLayout title="Dashboard" onSearch={onSearch}>
              <p>content</p>
            </DashboardLayout>
          </SideNavProvider>
        </RoleProvider>
      </AppProviders>
    </MemoryRouter>
  );

const sharedDrawer = () => document.getElementById('side-nav') as HTMLElement;

/** A phone: only the width the header calls a phone matches. */
const stubPhone = () =>
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('max-width: 767.98px'),
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(() => false),
    }))
  );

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

  it('keeps its own header and content but draws no second sidebar', () => {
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

  it('opens and closes the shared drawer from the header menu button', async () => {
    // The drawer button is a phone control, so this test is a phone.
    stubPhone();
    renderLayout();
    // The full controls row only appears once the session is known.
    await screen.findByRole('button', { name: 'Open account menu' });

    const button = screen.getByTestId('nav-menu-btn');
    const controls = screen.getByTestId('page-header-controls');
    expect(button).toHaveAttribute('aria-controls', 'side-nav');
    // The drawer button leads the header row on its own, left of the title,
    // so a phone reaches it with the left thumb.
    expect(controls).not.toContainElement(button);
    expect(button.parentElement).toHaveClass('page-header__bar');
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

  it('shows the signed-in user in the header instead of a placeholder person', async () => {
    renderLayout();
    const header = screen.getByTestId('page-header');

    await waitFor(() =>
      expect(within(header).getByText('GN')).toBeInTheDocument()
    );

    expect(header).not.toHaveTextContent('Campus Lead');
    expect(header).not.toHaveTextContent('Tier 2 Dispatcher');
  });

  it('keeps the page search below the header, at full width', () => {
    renderLayout(() => {});

    const search = screen.getByTestId('global-search');
    const header = screen.getByTestId('page-header');
    expect(header).not.toContainElement(search);
    expect(search.parentElement).toHaveClass('gh-page-search');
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