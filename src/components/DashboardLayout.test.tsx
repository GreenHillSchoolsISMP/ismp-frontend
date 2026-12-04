import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { DashboardLayout } from './DashboardLayout';
import { SideNavProvider } from './SideNav';

const renderLayout = (note?: string) =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AppProviders>
        <RoleProvider role="Department Supervisor">
          <SideNavProvider>
            <DashboardLayout title="Dashboard" note={note}>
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
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  it('keeps its own header and content but draws no second sidebar', () => {
    renderLayout();

    expect(
      screen.getByRole('heading', { name: 'Dashboard' })
    ).toBeInTheDocument();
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

  it('opens and closes the shared drawer from the header menu button', () => {
    renderLayout();

    const button = screen.getByTestId('nav-menu-btn');
    const header = screen.getByRole('banner');
    expect(button).toHaveAttribute('aria-controls', 'side-nav');
    const controls = header.querySelector('.page-banner__controls') as HTMLElement;
    expect(controls.lastElementChild).not.toBe(button);
    expect(controls.children[controls.children.length - 2]).toContainElement(button);
    expect(header.querySelector('.page-banner__lead')).not.toContainElement(button);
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
    const header = screen.getByRole('banner');

    // The profile arrives from the API, so the band fills in once it lands.
    expect(
      await within(header).findByText(
        'Department Supervisor | Greenhill Kibuli · Administration'
      )
    ).toBeInTheDocument();
    // The avatar sits in the one account slot at the end of the cluster.
    expect(
      header.querySelector('.page-banner__controls .app-header__account')
    ).not.toBeNull();
    expect(header).not.toHaveTextContent('Campus Lead');
    expect(header).not.toHaveTextContent('Tier 2 Dispatcher');
  });

  it('adds a page note after the signed-in role', async () => {
    renderLayout('Breach Queue');
    const header = screen.getByRole('banner');

    await waitFor(() =>
      expect(
        within(header).getByText('Department Supervisor | Breach Queue')
      ).toBeInTheDocument()
    );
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
