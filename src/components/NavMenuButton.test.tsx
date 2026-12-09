import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { Admindashboard } from '../pages/Admindashboard/Admindashboard';
import { SlaConfigurationPage } from '../pages/Admindashboard/SlaConfigurationPage';
import { NavMenuButton } from './NavMenuButton';
import { SideNavProvider } from './SideNav';

const renderWithDrawer = (page: React.ReactNode) =>
  render(
    <MemoryRouter initialEntries={['/admin']}>
      <AppProviders>
        <SideNavProvider>{page}</SideNavProvider>
      </AppProviders>
    </MemoryRouter>
  );

const drawer = () => screen.getByRole('complementary', { name: 'Application sections' });

describe('NavMenuButton', () => {
  beforeEach(() => {
    // The header only draws the drawer button on a phone, below 768px.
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
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  it('opens and closes the navigation drawer and reports its state', () => {
    renderWithDrawer(<NavMenuButton />);

    const button = screen.getByTestId('nav-menu-btn');
    expect(button).toHaveAttribute('aria-controls', 'side-nav');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveAccessibleName('Open navigation');
    expect(drawer()).not.toHaveClass('is-open');

    fireEvent.click(button);

    expect(drawer()).toHaveClass('is-open');
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAccessibleName('Close navigation');

    fireEvent.click(button);
    expect(drawer()).not.toHaveClass('is-open');
  });

  it('is available on the admin dashboard, which wears the shared page banner', () => {
    renderWithDrawer(<Admindashboard />);

    expect(screen.getByRole('heading', { level: 1, name: 'Admin dashboard' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('nav-menu-btn'));

    expect(drawer()).toHaveClass('is-open');
  });

  it('is available on the SLA configuration page', () => {
    renderWithDrawer(<SlaConfigurationPage />);

    expect(screen.getByRole('heading', { name: 'SLA Configuration' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('nav-menu-btn'));

    expect(drawer()).toHaveClass('is-open');
  });

  it('does nothing harmful when there is no drawer provider', () => {
    render(
      <MemoryRouter>
        <NavMenuButton />
      </MemoryRouter>
    );

    expect(() => fireEvent.click(screen.getByTestId('nav-menu-btn'))).not.toThrow();
  });
});
