import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { SideNavProvider } from './SideNav';
import { PageBanner } from './PageBanner';
import App from '../App';
import { queryClient } from '../api/queryClient';

beforeEach(() => installApiMock());
afterEach(cleanup);

describe('PageBanner', () => {
  it('shows the title, the line under it and the actions', () => {
    render(
      <MemoryRouter>
        <AppProviders>
        <SideNavProvider>
          <PageBanner
            title="Catalogue management"
            subtitle="Add or edit categories."
            actions={<button type="button">Back to dashboard</button>}
          />
        </SideNavProvider>
        </AppProviders>
      </MemoryRouter>
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Catalogue management' })).toBeInTheDocument();
    expect(screen.getByText('Add or edit categories.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to dashboard' })).toBeInTheDocument();
  });

  it('works without a subtitle or actions', () => {
    render(
      <MemoryRouter>
        <AppProviders>
        <SideNavProvider>
          <PageBanner title="SLA Configuration" />
        </SideNavProvider>
        </AppProviders>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'SLA Configuration' })).toBeInTheDocument();
  });
});

/**
 * The staff pages a reader moves between most often. Every one of them must
 * wear the same band: the work order allows a single sticky header, so a page
 * that grew a bar of its own shows up here.
 */
const STAFF_PAGES = [
  { path: '/staff/home', heading: /Home|What do you need/i },
  { path: '/requests', heading: /requests|tickets/i },
  { path: '/notifications', heading: /Notifications/i },
  { path: '/profile', heading: /Profile/i },
];

/** The cluster, in the one order every page draws it. */
const CONTROL_ORDER = ['notifications-btn', 'settings-btn', 'menu', 'account'];

function controlOrder(controls: HTMLElement): string[] {
  return Array.from(controls.children).map((child) => {
    const testId = child.getAttribute('data-testid');
    if (testId) return testId;
    if (child.matches('.page-banner__menu')) return 'menu';
    if (child.matches('.app-header__account')) return 'account';
    if (child.matches('.app-switcher')) return 'apps';
    return child.className || child.tagName.toLowerCase();
  });
}

function renderPage(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
}

describe('PageBanner across the staff pages', () => {
  beforeEach(() => {
    queryClient.clear();
  });

  afterEach(() => {
    cleanup();
    queryClient.clear();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it.each(STAFF_PAGES)(
    'gives $path the same banner and the same controls',
    async ({ path, heading }) => {
      renderPage(path);

      const banner = await screen.findByTestId(
        'page-banner',
        {},
        { timeout: 15_000 }
      );
      expect(banner.tagName).toBe('HEADER');
      expect(
        within(banner).getByRole('heading', { level: 1, name: heading })
      ).toBeInTheDocument();

      // The school wordmark travels with the band.
      expect(within(banner).getByText('GreenHill Schools')).toBeInTheDocument();
      expect(within(banner).getByText('ISMP')).toBeInTheDocument();

      const controls = within(banner).getByTestId('page-banner-controls');
      // The app grid is drawn only once the session is known, so it is
      // optional here; everything else sits in the same place on every page.
      const order = controlOrder(controls).filter((entry) => entry !== 'apps');
      expect(order).toEqual(CONTROL_ORDER);

      // No page keeps a page header of its own: one band, on every page.
      expect(document.querySelectorAll('header.page-banner')).toHaveLength(1);
      expect(document.querySelectorAll('header.app-header')).toHaveLength(0);
    }
  );

  it('opens the drawer from the same menu button on another page', async () => {
    const user = userEvent.setup();
    renderPage('/requests');

    const banner = await screen.findByTestId(
      'page-banner',
      {},
      { timeout: 15_000 }
    );
    const menu = within(banner).getByTestId('nav-menu-btn');
    expect(menu).toHaveAttribute('aria-controls', 'side-nav');

    await user.click(menu);
    await waitFor(() =>
      expect(document.getElementById('side-nav')).toHaveClass('is-open')
    );
    expect(menu).toHaveAttribute('aria-expanded', 'true');
  });

  // jsdom never applies media queries, so the viewports are checked by
  // asserting the rules that own each one plus the markup they hook onto.
  it('keeps one row of controls on a laptop (1440x900)', async () => {
    renderPage('/requests');

    const banner = await screen.findByTestId(
      'page-banner',
      {},
      { timeout: 15_000 }
    );
    const controls = within(banner).getByTestId('page-banner-controls');
    const lead = banner.querySelector('.page-banner__lead') as HTMLElement;

    // Both are flow children of the band, so the phone rule can reorder them.
    expect(controls.parentElement).toBe(banner);
    expect(lead.parentElement).toBe(banner);
    expect(controls.className).toContain('page-banner__controls');

    const css = readFileSync('src/components/PageBanner.css', 'utf8');
    // Wide screens: a single flex row that shrinks the title, never the cluster.
    expect(css).toMatch(/\.page-banner \{[^}]*justify-content: space-between/);
    expect(css).toMatch(/\.page-banner__controls \{[^}]*flex: 0 0 auto/);
    expect(css).toMatch(/\.page-banner__lead \{[^}]*min-width: 0/);
    // The stacked layout starts below 721px, i.e. after 393x852.
    expect(css).toMatch(/@media \(max-width: 720px\)/);
  });

  it('stacks the band with thumb-sized controls on a phone (393x852, 360x800)', async () => {
    renderPage('/requests');

    const banner = await screen.findByTestId(
      'page-banner',
      {},
      { timeout: 15_000 }
    );
    const controls = within(banner).getByTestId('page-banner-controls');

    // 393 and 360 share the <=720px rules, so both get the same stacking.
    expect(controls.parentElement).toBe(banner);

    const css = readFileSync('src/components/PageBanner.css', 'utf8');
    expect(css).toMatch(/\.page-banner \{[^}]*flex-direction: column/);
    // Thumbs first: the cluster sits above the title.
    expect(css).toMatch(/\.page-banner__controls\s*\{[^}]*order:\s*-1/);
    // 360px leaves no room for a second column, so the brand goes full width.
    expect(css).toMatch(/\.page-banner__brand \{[^}]*align-self: stretch/);
    // Every thumb target reaches 44px.
    expect(css).toMatch(
      /\.page-banner__icon-btn,\s*\n?\s*\.page-banner__controls \.app-header__icon-btn \{[^}]*width: 44px[^}]*height: 44px/
    );
    // The title block may shrink and wrap instead of forcing a sideways scroll.
    expect(css).toMatch(/\.page-banner__text \{[^}]*min-width: 0/);
  });
});
