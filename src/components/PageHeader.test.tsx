import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { SideNavProvider } from './SideNav';
import { PageHeader } from './PageHeader';

/**
 * Signs the tree in: the app grid and the account menu only exist for a
 * session, so the controls are only complete signed in.
 */
const signIn = () =>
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
            email: 'ada@greenhill.edu',
            name: 'Ada Lovelace',
            role: 'Administrator',
            is_staff: true,
            authorized_systems: ['ISMP', 'PMS', 'EID'],
          },
        }),
      } as Response)
    )
  );

beforeEach(() => {
  installApiMock();
  vi.stubEnv('VITE_SSO_ENABLED', 'true');
  signIn();
});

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
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

const renderHeader = (ui: React.ReactNode) =>
  render(
    <MemoryRouter>
      <AppProviders>
        <SideNavProvider>{ui}</SideNavProvider>
      </AppProviders>
    </MemoryRouter>
  );

describe('PageHeader', () => {
  it('shows the title and the page actions, and no brand line or subtitle', () => {
    renderHeader(
      <PageHeader
        title="Catalogue management"
        actions={<button type="button">Back to dashboard</button>}
      />
    );

    const header = screen.getByTestId('page-header');

    expect(within(header).getByRole('heading', { level: 1, name: 'Catalogue management' })).toBeInTheDocument();
    expect(header).not.toHaveTextContent('GreenHill Schools');
    expect(header.querySelector('.page-header__subtitle')).toBeNull();

    // Actions are the page's own, so they sit below the header, not inside it.
    const action = screen.getByRole('button', { name: 'Back to dashboard' });
    expect(action).toBeInTheDocument();
    expect(header).not.toContainElement(action);
  });

  it('works without page actions', () => {
    renderHeader(<PageHeader title="SLA Configuration" />);

    expect(screen.getByRole('heading', { name: 'SLA Configuration' })).toBeInTheDocument();
  });

  it('wears the shared controls in this order: apps, account, then the ⋮', async () => {
    renderHeader(<PageHeader title="Audit log" />);

    const controls = screen.getByTestId('page-header-controls');
    expect(controls).toHaveAttribute('aria-label', 'Page controls');

    // The session fetch decides whether the grid and the account exist.
    await screen.findByRole('button', { name: 'Open account menu' });

    const labels = Array.from(controls.querySelectorAll('button, a')).map(
      (element) => element.getAttribute('aria-label') ?? element.textContent?.trim()
    );
    // No bell: notifications have their own entry in the side rail.
    expect(labels).toEqual([
      'Open app switcher',
      'Open account menu',
      'Settings and more',
    ]);
  });

  it('has no drawer button once the rail is on screen, at 768px and up', async () => {
    renderHeader(<PageHeader title="Audit log" />);

    await screen.findByRole('button', { name: 'Open account menu' });

    // The rail is always there from 768px up, so nothing has to open it.
    expect(screen.queryByTestId('nav-menu-btn')).toBeNull();
  });

  it('puts the drawer button first on a phone, with account and the ⋮ last', async () => {
    stubPhone();
    renderHeader(<PageHeader title="Audit log" />);

    const controls = screen.getByTestId('page-header-controls');

    // The drawer button is the first thing in the bar, outside the controls.
    const bar = controls.parentElement as HTMLElement;
    expect(bar.firstElementChild).toBe(await screen.findByTestId('nav-menu-btn'));

    await screen.findByRole('button', { name: 'Open account menu' });

    // The grid has no button of its own on a phone: the ⋮ menu opens it.
    const labels = Array.from(controls.querySelectorAll('button, a')).map(
      (element) => element.getAttribute('aria-label') ?? element.textContent?.trim()
    );
    expect(labels).toEqual(['Open account menu', 'Settings and more']);
  });
});
