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

/** The one row of controls every staff banner wears, in this order. */
const CONTROL_LABELS = [
  'Open notifications',
  'Settings',
  'Open app switcher',
  'Open navigation',
  'Open account menu',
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
  const controls = within(screen.getByTestId('page-banner')).getByTestId(
    'page-banner-controls'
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

describe('staff page banner', () => {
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

  it.each(PAGES)('%s wears exactly one page banner with the shared controls', async (_name, page, path) => {
    renderPage(page, path);
    await screen.findByRole('button', { name: 'Open account menu' });

    expect(screen.getAllByTestId('page-banner')).toHaveLength(1);
    expect(controlLabels()).toEqual(CONTROL_LABELS);
  });

  it.each(PAGES)('%s keeps its title short and its line on one clamp', (_name, page, path) => {
    renderPage(page, path);

    const banner = screen.getByTestId('page-banner');
    const title = within(banner).getByRole('heading', { level: 1 });
    const subtitle = banner.querySelector('.page-banner__subtitle') as HTMLElement;

    expect(title.textContent!.trim().split(/\s+/).length).toBeLessThanOrEqual(4);
    expect(subtitle).not.toBeNull();
    expect(subtitle.textContent!.trim().split(/\s+/).length).toBeLessThanOrEqual(9);
  });

  it('keeps the admin actions below the banner, not inside it', () => {
    renderPage(<Admindashboard />);

    const banner = screen.getByTestId('page-banner');
    const auditLog = screen.getByTestId('admin-audit-log');

    expect(banner).not.toContainElement(auditLog);
    expect(screen.getByRole('button', { name: 'Export Report' })).toBeInTheDocument();
  });
});