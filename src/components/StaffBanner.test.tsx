import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../context/AppProviders';
import { installApiMock } from '../test/apiMock';
import { RoleProvider } from '../test/RoleProvider';
import { AuditLog } from '../pages/AuditLog/AuditLog';
import { Admindashboard } from '../pages/Admindashboard/Admindashboard';
import { SlaConfigurationPage } from '../pages/Admindashboard/SlaConfigurationPage';
import { Settings } from '../pages/Settings/Settings';
import { SideNavProvider } from './SideNav';

/**
 * The one row of controls every staff header wears on a laptop, in this order:
 * the ⋮ menu is the last thing in the row, after the account.
 */
const CONTROL_LABELS = [
  'Open notifications',
  'Open app switcher',
  'Open account menu',
  'Settings and more',
];

/**
 * Signs the tree in: the controls include the app grid and the account menu,
 * and both only exist for a session, so the banner is only complete signed in.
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

const renderPage = (page: React.ReactNode, path = '/admin') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders>
        <RoleProvider role="Administrator">
          <SideNavProvider>{page}</SideNavProvider>
        </RoleProvider>
      </AppProviders>
    </MemoryRouter>
  );

const controlLabels = () => {
  const controls = within(screen.getByTestId('page-header')).getByTestId(
    'page-header-controls'
  );
  return Array.from(controls.querySelectorAll('button, a')).map(
    (element) => element.getAttribute('aria-label') ?? element.textContent?.trim()
  );
};

const PAGES: Array<[string, React.ReactNode, string]> = [
  ['Admin dashboard', <Admindashboard />, '/admin'],
  ['SLA configuration', <SlaConfigurationPage />, '/admin/sla'],
  ['Settings', <Settings />, '/settings'],
  ['Audit log', <AuditLog />, '/admin/audit'],
];

describe('staff page header', () => {
  beforeEach(() => {
    installApiMock();
    vi.stubEnv('VITE_SSO_ENABLED', 'true');
    signIn();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    document.body.style.overflow = '';
  });

  it.each(PAGES)('%s wears exactly one page header with the shared controls', async (_name, page, path) => {
    renderPage(page, path);
    await screen.findByRole('button', { name: 'Open account menu' });

    expect(screen.getAllByTestId('page-header')).toHaveLength(1);
    expect(controlLabels()).toEqual(CONTROL_LABELS);

    // At 768px and up the rail is always on screen, so nothing opens it.
    expect(screen.queryByTestId('nav-menu-btn')).toBeNull();
  });

  it.each(PAGES)('%s keeps its title short and adds no second line', (_name, page, path) => {
    renderPage(page, path);

    const header = screen.getByTestId('page-header');
    const title = within(header).getByRole('heading', { level: 1 });

    expect(title.textContent!.trim().split(/\s+/).length).toBeLessThanOrEqual(4);
    expect(header).not.toHaveTextContent('GreenHill Schools');
    expect(header.querySelector('.page-header__subtitle')).toBeNull();
  });

  it('keeps the admin actions below the header, not inside it', () => {
    renderPage(<Admindashboard />);

    const header = screen.getByTestId('page-header');
    const auditLog = screen.getByTestId('admin-audit-log');

    expect(header).not.toContainElement(auditLog);
    expect(screen.getByRole('button', { name: 'Export Report' })).toBeInTheDocument();
  });
});