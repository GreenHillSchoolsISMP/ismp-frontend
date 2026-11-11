import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { DashboardLayout } from './DashboardLayout';
import { SideNavProvider } from './SideNav';

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={['/dashboard']}>
      <AppProviders>
        <RoleProvider role="Department Supervisor">
          <SideNavProvider>
            <DashboardLayout title="Dashboard">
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

    const button = screen.getByTestId('menu-btn');
    expect(button).toHaveAttribute('aria-controls', 'side-nav');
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
});
