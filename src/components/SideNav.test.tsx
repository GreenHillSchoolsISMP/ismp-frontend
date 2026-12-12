import {
  render,
  screen,
  cleanup,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { PageHeader } from './PageHeader';
import { SideNavProvider } from './SideNav';
import { readFileSync } from 'node:fs';

let waitingToSign = 0;
/** The rail asks the same hook the dashboard card does; the count is all it needs. */
vi.mock('../hooks/useAwaitingCertificates', () => ({
  useAwaitingCertificates: () => ({ items: [], count: waitingToSign }),
}));

/**
 * jsdom has no layout engine, so the drawer's scroll contract is checked
 * against the stylesheet itself.
 */
function readSideNavCss(): string {
  // `URL` inside jsdom resolves against the document, so build the path by hand.
  const self = decodeURIComponent(import.meta.url.replace(/^file:\/\//, ''));
  const dir = self.slice(0, self.lastIndexOf('/')).replace(/^\/(?=[A-Za-z]:)/, '');
  return readFileSync(`${dir}/SideNav.css`, 'utf8').replace(/\r\n/g, '\n');
}

function renderNav(path = '/requests', role = 'Staff') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders>
        <RoleProvider role={role}>
          <SideNavProvider>
            <PageHeader title="Requests" />
            <Routes>
              <Route path="/staff" element={<p>landing page</p>} />
              <Route path="/staff/home" element={<p>home page</p>} />
              <Route path="/requests" element={<p>requests page</p>} />
              <Route path="/officer" element={<p>officer page</p>} />
              <Route path="/dashboard" element={<p>dashboard page</p>} />
              <Route path="/admin" element={<p>admin page</p>} />
              <Route path="/settings" element={<p>settings page</p>} />
            </Routes>
          </SideNavProvider>
        </RoleProvider>
      </AppProviders>
    </MemoryRouter>
  );
}

const drawer = () =>
  screen.getByRole('complementary', { name: 'Application sections' });

describe('Side navigation', () => {
  beforeEach(() => {
    // The drawer button in the page header is a phone control, so the header
    // has to be a phone for these tests to reach it.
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
    waitingToSign = 0;
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  test('renders every destination grouped by section', () => {
    renderNav();

    expect(
      screen.getByRole('navigation', { name: 'Sections' })
    ).toBeInTheDocument();
    expect(screen.getByText('Workspace')).toBeInTheDocument();
    expect(screen.getByText('Tickets')).toBeInTheDocument();
    expect(screen.getByText('Raise a request')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();

    const expected: [string, string][] = [
      ['Home', '/staff/home'],
      ['My tickets', '/requests'],
      ['Notifications', '/notifications'],
      ['Report an incident', '/report-incident'],
      ['Request a service', '/request-service'],
      ['Settings', '/settings'],
      ['Help & FAQs', '/faqs'],
    ];

    for (const [label, href] of expected) {
      const link = within(drawer()).getByRole('link', { name: label });
      expect(link).toHaveAttribute('href', href);
    }

    // Nothing role-specific is offered to plain staff.
    expect(screen.queryByRole('link', { name: 'Campus queue' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Dashboard' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Escalated to me' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Audit Log' })).toBeNull();
    expect(screen.queryByText('Administration')).toBeNull();
  });

  test('highlights the section matching the current route', () => {
    renderNav('/requests');

    expect(
      within(drawer()).getByRole('link', { name: 'My tickets' })
    ).toHaveClass('is-active');
    expect(
      within(drawer()).getByRole('link', { name: 'Settings' })
    ).not.toHaveClass('is-active');
  });

  test('the drawer logo is a plain image, not a link', () => {
    renderNav();

    const drawerLogo = document.querySelector('.side-nav__logo');
    expect(drawerLogo).not.toBeNull();
    expect(drawerLogo?.closest('a')).toBeNull();
    expect(drawerLogo?.closest('button')).toBeNull();

    expect(
      screen.queryByRole('link', { name: 'GreenHill ISMP home' })
    ).not.toBeInTheDocument();
  });

  test('the drawer logo uses the circular staff badge and the new logo file', () => {
    renderNav();

    const badge = document.querySelector('.side-nav__logo');
    expect(badge).not.toBeNull();
    expect(badge).toHaveClass('staff-logo');

    const image = badge?.querySelector('img');
    expect(image).not.toBeNull();
    expect(image).toHaveClass('staff-logo__image');
    expect(image?.getAttribute('src')).toContain('ismp-logo');
  });

  test('the header button opens the drawer and Escape closes it', () => {
    renderNav();

    expect(drawer()).not.toHaveClass('is-open');

    const toggle = screen.getByRole('button', { name: 'Open navigation' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveAttribute('aria-controls', 'side-nav');

    fireEvent.click(toggle);

    expect(drawer()).toHaveClass('is-open');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(
      within(drawer()).getByRole('button', { name: 'Close navigation' })
    ).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(drawer()).not.toHaveClass('is-open');
    expect(document.body.style.overflow).toBe('');
  });

  test('picking a link navigates and dismisses the drawer', () => {
    renderNav();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation' })
    );

    fireEvent.click(
      within(drawer()).getByRole('link', { name: 'Settings' })
    );

    expect(screen.getByText('settings page')).toBeInTheDocument();
    expect(drawer()).not.toHaveClass('is-open');
  });
  test('Home goes to the staff platform, not the public page', () => {
    renderNav();

    fireEvent.click(
      screen.getByRole('button', { name: 'Open navigation' })
    );

    const home = screen.getByRole('link', { name: 'Home' });
    expect(home).toHaveAttribute('href', '/staff/home');

    fireEvent.click(home);

    expect(screen.getByText('home page')).toBeInTheDocument();
  });

  test('omits the signed-in user panel and help card from the sidebar', () => {
    renderNav();

    const rail = drawer();
    expect(within(rail).queryByTestId('side-nav-user-name')).toBeNull();
    expect(within(rail).queryByRole('button', { name: 'Account options' })).toBeNull();
    expect(within(rail).queryByText('Need a hand?')).toBeNull();
    expect(within(rail).queryByText('Browse help & FAQs')).toBeNull();
  });

  test('keeps one tab stop in the rail and moves it with the arrow keys', () => {
    renderNav('/requests');

    const links = within(drawer()).getAllByRole('link');
    const tabbable = links.filter((link) => link.getAttribute('tabindex') === '0');
    expect(tabbable).toHaveLength(1);
    // The current route owns the single tab stop.
    expect(tabbable[0]).toHaveAccessibleName('My tickets');

    fireEvent.keyDown(within(drawer()).getByRole('navigation', { name: 'Sections' }), {
      key: 'ArrowDown',
    });

    expect(
      within(drawer()).getByRole('link', { name: 'Report an incident' })
    ).toHaveFocus();
    expect(
      links.filter((link) => link.getAttribute('tabindex') === '0')
    ).toHaveLength(1);
    expect(
      within(drawer()).getByRole('link', { name: 'Report an incident' })
    ).toHaveAttribute('tabindex', '0');

    const nav = within(drawer()).getByRole('navigation', { name: 'Sections' });
    fireEvent.keyDown(nav, { key: 'ArrowUp' });
    expect(
      within(drawer()).getByRole('link', { name: 'My tickets' })
    ).toHaveFocus();

    fireEvent.keyDown(nav, { key: 'ArrowUp' });
    expect(
      within(drawer()).getByRole('link', { name: 'Notifications' })
    ).toHaveFocus();

    fireEvent.keyDown(nav, { key: 'ArrowUp' });
    expect(within(drawer()).getByRole('link', { name: 'Home' })).toHaveFocus();

    // ArrowUp from the first entry wraps to the last one.
    fireEvent.keyDown(nav, { key: 'ArrowUp' });
    expect(
      within(drawer()).getByRole('link', { name: 'Help & FAQs' })
    ).toHaveFocus();

    fireEvent.keyDown(nav, { key: 'Home' });
    expect(within(drawer()).getByRole('link', { name: 'Home' })).toHaveFocus();

    fireEvent.keyDown(nav, { key: 'End' });
    expect(
      within(drawer()).getByRole('link', { name: 'Help & FAQs' })
    ).toHaveFocus();
  });

  test('Space activates the focused entry', () => {
    renderNav('/requests');

    const nav = within(drawer()).getByRole('navigation', { name: 'Sections' });
    fireEvent.keyDown(nav, { key: 'Home' });
    expect(within(drawer()).getByRole('link', { name: 'Home' })).toHaveFocus();

    fireEvent.keyDown(nav, { key: ' ' });

    expect(screen.getByText('home page')).toBeInTheDocument();
  });

  describe('the Certificates badge', () => {
    test('counts the certificates waiting for this person in red', () => {
      waitingToSign = 3;
      renderNav('/staff/home', 'Department Supervisor');

      const badge = screen.getByTestId('side-nav-certificates-badge');
      expect(badge).toHaveTextContent('3');
      expect(
        within(drawer()).getByRole('link', { name: /Certificates/ })
      ).toHaveTextContent('3 waiting for your signature');
    });

    test('caps the count at 9+ and hides itself at zero', () => {
      waitingToSign = 14;
      const view = renderNav('/staff/home', 'Campus Action Officer');
      expect(screen.getByTestId('side-nav-certificates-badge')).toHaveTextContent('9+');
      view.unmount();

      waitingToSign = 0;
      renderNav('/staff/home', 'Campus Action Officer');
      expect(screen.queryByTestId('side-nav-certificates-badge')).toBeNull();
    });
  });

  test('renders the single travelling highlight behind the items', () => {
    renderNav('/requests');

    const highlight = drawer().querySelector('.side-nav__highlight');
    expect(highlight).not.toBeNull();
    expect(highlight).toHaveAttribute('aria-hidden', 'true');
    expect(drawer().querySelectorAll('.side-nav__highlight')).toHaveLength(1);
  });

  describe('menu by role', () => {
    const extraPages: Record<string, string[]> = {
      Staff: [],
      Teacher: [],
      Student: [],
      Parent: [],
      'Campus Action Officer': ['Campus queue', 'Overview', 'Certificates', 'Resource register', 'Bookings & calendar', 'Issuance & returns', 'Work orders'],
      'Department Supervisor': ['Campus queue', 'Dashboard', 'Escalated to me', 'Overview', 'Certificates', 'Reports & analytics', 'Resource register', 'Bookings & calendar', 'Issuance & returns', 'Work orders'],
      'Department Head': ['Overview', 'Dashboard', 'Escalated to me', 'Team workload', 'Certificates', 'Reports & analytics', 'Resource register', 'Bookings & calendar', 'Issuance & returns', 'Work orders'],
      Administrator: [
        'Campus queue',
        'Manage tickets',
        'Escalated to me',
        'Team workload',
        'Overview',
        'Certificates',
        'Reports & analytics',
        'Resource register',
        'Bookings & calendar', 'Issuance & returns', 'Work orders',
        'Dashboard',
        'Audit Log',
        'SLA timers',
        'Catalogue',
        'FAQ editor',
      ],
      'Unrecognized role': [],
    };

    const guardedLabels = [
      'Campus queue',
      'Dashboard',
      'Manage tickets',
      'Escalated to me',
      'Team workload',
      'Overview',
      'Certificates',
      'Reports & analytics',
      'Resource register',
      'Bookings & calendar', 'Issuance & returns', 'Work orders',
      'Audit Log',
      'SLA timers',
      'Catalogue',
      'FAQ editor',
    ];

    /** Every guarded entry, so the menu and the route guard cannot drift apart. */
    const guardedHrefs: Record<string, string> = {
      'Campus queue': '/officer',
      Dashboard: '/admin',
      'Manage tickets': '/dashboard',
      'Escalated to me': '/escalations',
      'Team workload': '/team-workload',
      Overview: '/facilities-overview',
      Certificates: '/certificates',
      'Reports & analytics': '/facilities-reports',
      'Resource register': '/resources',
      'Bookings & calendar': '/bookings',
      'Issuance & returns': '/issuance',
      'Work orders': '/work-orders',
      'Audit Log': '/admin/audit-log',
      'SLA timers': '/sla-configuration',
      Catalogue: '/admin/catalogue',
      'FAQ editor': '/admin/faqs',
    };

    test('places the administrator dashboard immediately after Home', () => {
      renderNav('/staff/home', 'Administrator');

      const workspaceLinks = within(drawer())
        .getAllByRole('link')
        .map((link) => link.textContent?.trim());
      const homeIndex = workspaceLinks.indexOf('Home');

      expect(workspaceLinks[homeIndex + 1]).toBe('Dashboard');
    });

    test.each(['Department Supervisor', 'Department Head', 'Administrator'])(
      'puts Reports & analytics in its own Insights group after Resources for a %s',
      (role) => {
        renderNav('/staff/home', role);

        const links = within(drawer())
          .getAllByRole('link')
          .map((link) => link.textContent?.trim());

        expect(within(drawer()).getByText('Insights')).toBeInTheDocument();
        expect(links.indexOf('Reports & analytics')).toBeGreaterThan(links.indexOf('Notifications'));
        expect(links[links.indexOf('Reports & analytics') + 1]).toBe('Report an incident');
      }
    );

    test('groups an administrator\'s links into Workspace, Tickets and Resources', () => {
      renderNav('/staff/home', 'Administrator');

      const links = within(drawer())
        .getAllByRole('link')
        .map((link) => link.textContent?.trim());

      expect(links.slice(0, 5)).toEqual(['Home', 'Dashboard', 'Overview', 'Certificates', 'Notifications']);
      expect(links.slice(5, 7)).toEqual(['My tickets', 'Campus queue']);
      expect(links.indexOf('Resource register')).toBeGreaterThan(links.indexOf('Team workload'));
      expect(links.indexOf('Work orders')).toBeLessThan(links.indexOf('Reports & analytics'));
    });

    test('does not offer Reports & analytics to an officer', () => {
      renderNav('/staff/home', 'Campus Action Officer');

      expect(within(drawer()).queryByRole('link', { name: 'Reports & analytics' })).not.toBeInTheDocument();
    });

    for (const [role, labels] of Object.entries(extraPages)) {
      test(`${role} sees only the pages it may open`, () => {
        renderNav('/staff/home', role);

        for (const label of guardedLabels) {
          const link = screen.queryByRole('link', { name: label });
          if (labels.includes(label)) {
            expect(link).not.toBeNull();
            const href =
              label === 'Dashboard' && role !== 'Administrator'
                ? '/dashboard'
                : guardedHrefs[label];
            expect(link).toHaveAttribute('href', href);
          } else {
            expect(link).toBeNull();
          }
        }

        // Every role keeps Home, its own requests and the shared entries.
        expect(
          screen.getByRole('link', { name: 'Home' })
        ).toHaveAttribute('href', '/staff/home');
        expect(screen.getByRole('link', { name: 'My tickets' })).toHaveAttribute(
          'href',
          '/requests'
        );
      });
    }

    test('keeps Raise a request to the two things anyone can raise', () => {
      renderNav('/staff/home', 'Administrator');

      const requestGroup = screen.getByText('Raise a request').parentElement;
      const links = within(requestGroup!).getAllByRole('link');
      expect(links.map((link) => link.textContent?.trim())).toEqual([
        'Report an incident',
        'Request a service',
      ]);
    });

    test('gives administrators their own Administration group', () => {
      renderNav('/staff/home', 'Administrator');

      const group = screen.getByText('Administration').parentElement;
      const links = within(group!).getAllByRole('link');
      expect(links.map((link) => link.textContent?.trim())).toEqual([
        'Audit Log',
        'SLA timers',
        'Catalogue',
        'FAQ editor',
      ]);
    });

    test('shows the Administration group to no one else', () => {
      for (const role of ['Staff', 'Campus Action Officer', 'Department Supervisor', 'Department Head']) {
        const { unmount } = renderNav('/staff/home', role);
        expect(screen.queryByText('Administration')).toBeNull();
        unmount();
      }
    });
  });
});

describe('phone drawer', () => {
  const rail = () =>
    screen.getByRole('complementary', { name: 'Application sections' });
  const backdrop = () =>
    document.querySelector('.side-nav__backdrop') as HTMLElement;
  const menuButton = () =>
    screen.getByRole('button', { name: 'Open navigation' });

  beforeEach(() => {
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
    document.documentElement.style.overflow = '';
  });

  test('opens over a backdrop from the right and locks the page behind', () => {
    renderNav();

    expect(rail()).not.toHaveClass('is-open');
    expect(backdrop()).not.toHaveClass('is-open');

    fireEvent.click(menuButton());

    expect(rail()).toHaveClass('is-open');
    expect(backdrop()).toHaveClass('is-open');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.documentElement.style.overflow).toBe('hidden');
  });

  test('moves focus inside, then hands it back to the menu button', async () => {
    renderNav();

    const trigger = menuButton();
    trigger.focus();
    fireEvent.click(trigger);

    const closeBtn = within(rail()).getByRole('button', {
      name: 'Close navigation',
    });
    await waitFor(() => expect(closeBtn).toHaveFocus());

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(menuButton()).toHaveFocus());
    expect(document.body.style.overflow).toBe('');
  });

  test('closes when the page behind is tapped', () => {
    renderNav();

    fireEvent.click(menuButton());
    expect(rail()).toHaveClass('is-open');

    fireEvent.click(backdrop());

    expect(rail()).not.toHaveClass('is-open');
    expect(document.body.style.overflow).toBe('');
  });

  test('the header leads with the menu button and ends with the ⋮ menu', () => {
    renderNav();

    const bar = document.querySelector('.page-header__bar') as HTMLElement;
    expect(bar).not.toBeNull();
    expect(bar.firstElementChild).toBe(menuButton());

    const controls = document.querySelector(
      '.page-header__controls'
    ) as HTMLElement;
    expect(controls).not.toBeNull();
    // The account is second to last and the ⋮ menu is the last thing in the row.
    const account = controls.querySelector('.app-header__account');
    expect(account).not.toBeNull();
    expect(account?.nextElementSibling).toBe(
      controls.querySelector('.header-more__btn')
    );
    expect(controls.lastElementChild).toHaveClass('header-more__btn');
  });

  test('scrolls its own content on a narrow viewport instead of clipping', () => {
    const css = readSideNavCss();
    const rule = (selector: string) => {
      const start = css.indexOf(`\n${selector} {`);
      expect(start).toBeGreaterThan(-1);
      return css.slice(start, css.indexOf('}', start));
    };

    const drawer = rule('.side-nav');
    // Pinned to the right edge, off-screen until opened, and scrollable.
    expect(drawer).toContain('right: 10px');
    expect(drawer).toContain('translateX(calc(100%');
    expect(drawer).toContain('overflow-y: auto');
    expect(drawer).toContain('overscroll-behavior: contain');
    // Its height follows the visible viewport and respects the safe areas.
    expect(drawer).toContain('100dvh');
    expect(drawer).toContain('var(--safe-top)');
    expect(drawer).toContain('var(--safe-bottom)');

    // The blocks inside must not shrink, or the lower items become unreachable.
    for (const selector of [
      '.side-nav__head',
      '.side-nav__nav',
    ]) {
      expect(rule(selector)).toContain('flex: 0 0 auto');
    }

    // Phone widths retain a visible strip of the page; tablets use a fixed width.
    expect(css).toContain('width: min(300px, 80vw)');
    expect(drawer).toContain('width: 320px');
    expect(rule('.side-nav__close')).toContain('align-self: flex-start');
    expect(css).toContain('width: 72px');
  });
});
