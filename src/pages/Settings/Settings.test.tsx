import {
  render,
  screen,
  fireEvent,
  cleanup,
  within,
  waitFor,
} from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { FIXTURES, installApiMock } from '../../test/apiMock';
import { apiClient } from '../../api/client';
import { Settings } from './Settings';

/** Auth's account page, where the name and photo are edited. */
const ACCOUNT_URL = 'https://auth.example.test/profile';

function renderSettings() {
  return render(
    <MemoryRouter>
      <AppProviders>
        <Settings />
      </AppProviders>
    </MemoryRouter>
  );
}

/** The profile card, so assertions never match the same text elsewhere on the page. */
function accountCard(): HTMLElement {
  return screen.getByRole('region', { name: 'Account' });
}

describe('Settings — profile banner', () => {
  beforeEach(() => {
    installApiMock();
    vi.stubEnv('VITE_AUTH_ACCOUNT_URL', ACCOUNT_URL);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    window.localStorage.clear();
  });

  it('shows the signed-in user from the backend profile', async () => {
    renderSettings();

    const card = within(accountCard());
    expect(await card.findByText('Grace Nabwire')).toBeInTheDocument();
    // The address renders as local part + "@domain" so it can only wrap there.
    expect(card.getByTitle('grace.nabwire@greenhill.edu')).toHaveTextContent(
      'grace.nabwire@greenhill.edu'
    );
    // The role and place sit under the name as short tags.
    expect(card.getByText('Staff')).toBeInTheDocument();
    expect(card.getByText('Administration')).toBeInTheDocument();
    expect(card.getByRole('link', { name: 'Edit profile' })).toHaveAttribute(
      'href',
      ACCOUNT_URL
    );
  });

  it('sends the browser to the GreenHill account page from Edit profile', async () => {
    renderSettings();

    // The name and photo are edited in Auth, so the button is a link there.
    expect(
      await screen.findByRole('link', { name: 'Edit profile' })
    ).toHaveAttribute('href', ACCOUNT_URL);
  });

  it('shows a loading state while the user is being loaded', () => {
    renderSettings();

    expect(screen.getByText('Loading your account…')).toBeInTheDocument();
  });

  it('shows an error with Try again when the profile fails, and retries', async () => {
    installApiMock({ failWith: { '/profile/': 500 } });
    renderSettings();

    expect(
      await screen.findByText('Could not load your account.')
    ).toBeInTheDocument();

    // The backend comes back, then the user retries.
    vi.restoreAllMocks();
    installApiMock();
    fireEvent.click(screen.getByRole('button', { name: /Try again/i }));

    expect(await screen.findByText('Grace Nabwire')).toBeInTheDocument();
    expect(
      screen.queryByText('Could not load your account.')
    ).not.toBeInTheDocument();
  });

  it('no longer shows the legal links anywhere on the page', async () => {
    renderSettings();

    // Wait for the page to settle on real data, then check the whole page.
    expect(await screen.findByText('Grace Nabwire')).toBeInTheDocument();
    expect(screen.queryByText('Terms of use')).not.toBeInTheDocument();
    expect(screen.queryByText('Privacy notice')).not.toBeInTheDocument();
    expect(screen.queryByText('Open-source licences')).not.toBeInTheDocument();
    expect(
      document.querySelector('.settings-links, .settings-link')
    ).toBeNull();
  });

  it('hides the fields the backend does not provide', async () => {
    vi.restoreAllMocks();
    installApiMock({
      profile: { ...FIXTURES.profile, email: '', department_name: '' },
    });

    renderSettings();

    const card = within(accountCard());
    expect(await card.findByText('Grace Nabwire')).toBeInTheDocument();
    expect(
      card.queryByTitle('grace.nabwire@greenhill.edu')
    ).not.toBeInTheDocument();
    // The role stays; the department, which the backend left empty, is not shown.
    expect(card.getByText('Staff')).toBeInTheDocument();
    expect(card.queryByText('Administration')).not.toBeInTheDocument();
  });
});

describe('Settings — the list and its panels', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  const item = (name: RegExp | string) =>
    screen.getByRole('button', { name });

  /** The server keeps what was saved, as the real one does. */
  const saveLikeTheServer = () => {
    let saved = { ...FIXTURES.profile };
    vi.mocked(apiClient.patch).mockImplementation((async (
      url: string,
      body: Record<string, unknown>
    ) => {
      if (url === '/profile/settings/') saved = { ...saved, ...body };
      return { data: saved };
    }) as never);
  };

  it('lists every section on one screen, with nothing open', () => {
    renderSettings();

    for (const name of [
      'Appearance',
      'Notifications',
      'Bin storage',
      'About the system',
      'Restore default settings',
    ]) {
      expect(item(new RegExp(`^${name}`))).toBeInTheDocument();
    }
    // Signing out lives in the header account menu, not here.
    expect(
      screen.queryByRole('button', { name: /^Log out/ })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Application')).not.toBeInTheDocument();
  });

  it('shows a short note on the right of the list items that have one', () => {
    renderSettings();

    expect(item(/^Appearance/)).toHaveTextContent('Light');
    expect(item(/^Notifications/)).toHaveTextContent('2 of 2 on');
    expect(item(/^Bin storage/)).toHaveTextContent('0 deleted');
    expect(screen.queryByRole('button', { name: /^Security/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Two-factor off/i)).not.toBeInTheDocument();
  });

  it('does not persist removed Security preferences', async () => {
    renderSettings();
    expect(await screen.findByText('Grace Nabwire')).toBeInTheDocument();

    const saved = JSON.parse(
      window.localStorage.getItem('ismp.settings') ?? '{}'
    ) as Record<string, unknown>;
    expect(saved).not.toHaveProperty('twoFactor');
    expect(saved).not.toHaveProperty('loginAlerts');
  });

  /** The cards that sit under one of the group headings. */
  const groupOf = (name: string) => {
    const section = screen.getByRole('heading', { name }).closest('section');
    if (!section) throw new Error(`No group heading called ${name}`);
    return within(section);
  };

  it('groups the cards under the same headings as the sidebar', () => {
    renderSettings();

    const preferences = groupOf('Preferences');
    expect(preferences.getByRole('button', { name: /^Appearance/ })).toBeInTheDocument();
    expect(preferences.getByRole('button', { name: /^Notifications/ })).toBeInTheDocument();
    expect(preferences.queryByRole('button', { name: /^Security/ })).not.toBeInTheDocument();

    const workspace = groupOf('Workspace');
    expect(workspace.getByRole('button', { name: /^Bin storage/ })).toBeInTheDocument();
    expect(workspace.queryByRole('button', { name: /^Help and feedback/ })).not.toBeInTheDocument();
    expect(workspace.getByRole('button', { name: /^About the system/ })).toBeInTheDocument();
    // Staff cannot see the catalogue, and the heading still stands for the rest.
    expect(workspace.queryByRole('button', { name: /^Catalogue/ })).not.toBeInTheDocument();

    const account = groupOf('Account');
    expect(
      account.getByRole('button', { name: /^Restore default settings/ })
    ).toBeInTheDocument();
    expect(account.queryByRole('button', { name: /^Log out/ })).not.toBeInTheDocument();
    // The group keeps its heading with the one card left in it.
    expect(account.getByRole('button')).toBeInTheDocument();
  });

  it('keeps the catalogue in the workspace group for an administrator', async () => {
    vi.restoreAllMocks();
    installApiMock({ profile: { ...FIXTURES.profile, role: 'Admin' } });
    renderSettings();

    const workspace = await waitFor(() => groupOf('Workspace'));
    await waitFor(() =>
      expect(
        workspace.getByRole('button', { name: /^Catalogue/ })
      ).toBeInTheDocument()
    );
  });

  it('opens the about panel with the version details, and closes it again', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^About the system/));

    const panel = within(screen.getByRole('dialog', { name: 'About the system' }));
    expect(panel.getByText('Application')).toBeInTheDocument();
    expect(panel.getByText('Version')).toBeInTheDocument();
    expect(panel.getByText('Build')).toBeInTheDocument();
    expect(panel.getByText('Environment')).toBeInTheDocument();
    expect(panel.getByText('Campus')).toBeInTheDocument();
    // The bundle's own stamp sits with the server's facts.
    expect(panel.getByText('Interface')).toBeInTheDocument();

    await user.click(panel.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes a panel with Escape', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Appearance/));
    expect(screen.getByRole('dialog', { name: 'Appearance' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('changes the notification settings from their panel, and the list note follows', async () => {
    saveLikeTheServer();
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Notifications/));
    const panel = within(screen.getByRole('dialog', { name: 'Notifications' }));
    await user.click(panel.getByRole('switch', { name: 'Ticket updates' }));
    await user.click(panel.getByRole('button', { name: 'Close' }));

    await waitFor(() =>
      expect(item(/^Notifications/)).toHaveTextContent('1 of 2 on')
    );
  });

  it('switches the theme from the appearance panel', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Appearance/));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Appearance' })).getByRole('radio', {
        name: 'Dark',
      })
    );
    await user.keyboard('{Escape}');

    expect(item(/^Appearance/)).toHaveTextContent('Dark');
  });

  it('restores the default settings from the list', async () => {
    saveLikeTheServer();
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Notifications/));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Notifications' })).getByRole('switch', {
        name: 'Ticket updates',
      })
    );
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(item(/^Notifications/)).toHaveTextContent('1 of 2 on')
    );

    await user.click(item(/^Restore default settings/));

    await waitFor(() =>
      expect(item(/^Notifications/)).toHaveTextContent('2 of 2 on')
    );
    expect(screen.getByRole('status')).toHaveTextContent('Default settings restored.');
  });
});

describe('Settings — appearance, motion and the build stamp', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    const root = document.documentElement;
    root.removeAttribute('data-theme');
    root.classList.remove('reduce-motion');
  });

  const item = (name: RegExp) => screen.getByRole('button', { name });

  const appearancePanel = () =>
    within(screen.getByRole('dialog', { name: 'Appearance' }));

  /** A device that is (or is not) in dark mode, as the browser reports it. */
  function stubDeviceDarkMode(dark: boolean) {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: dark && query.includes('prefers-color-scheme: dark'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  }

  it('opens in Light even on a device that is in dark mode', async () => {
    stubDeviceDarkMode(true);
    renderSettings();

    expect(await screen.findByText('Grace Nabwire')).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(item(/^Appearance/)).toHaveTextContent('Light');
  });

  it('follows the device only while System is chosen, and remembers the choice', async () => {
    stubDeviceDarkMode(true);
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Appearance/));
    await user.click(appearancePanel().getByRole('radio', { name: 'System' }));
    await user.keyboard('{Escape}');

    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    expect(item(/^Appearance/)).toHaveTextContent('System');
    // The choice is kept, so a reload still follows the device.
    expect(window.localStorage.getItem('ismp.theme')).toBe('system');
  });

  it('turns animations off everywhere while Reduce motion is on', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Appearance/));
    const motion = appearancePanel().getByRole('switch', { name: 'Reduce motion' });

    await user.click(motion);
    expect(document.documentElement).toHaveClass('reduce-motion');

    await user.click(motion);
    expect(document.documentElement).not.toHaveClass('reduce-motion');
  });

  it('applies the reduce-motion choice saved on this device when the page opens', async () => {
    // What a returning visitor has on the device, applied before the server answers.
    window.localStorage.setItem(
      'ismp.settings',
      JSON.stringify({
        notifyTicketUpdates: true,
        notifyReminders: true,
        reduceMotion: true,
      })
    );
    renderSettings();

    expect(document.documentElement).toHaveClass('reduce-motion');
    expect(await screen.findByText('Grace Nabwire')).toBeInTheDocument();
  });

  it('puts the theme back when the defaults are restored', async () => {
    stubDeviceDarkMode(false);
    const user = userEvent.setup();
    renderSettings();

    await user.click(item(/^Appearance/));
    await user.click(appearancePanel().getByRole('radio', { name: 'Dark' }));
    await user.keyboard('{Escape}');
    await waitFor(() => expect(item(/^Appearance/)).toHaveTextContent('Dark'));

    await user.click(item(/^Restore default settings/));

    await waitFor(() => expect(item(/^Appearance/)).toHaveTextContent('Light'));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('stamps the version, commit and build time at the foot of the page', async () => {
    renderSettings();

    // Written into the bundle by vite.config.ts, so it can never go stale.
    expect(
      await screen.findByText(
        /^ISMP \d+\.\d+\.\d+ · \S+ · \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/
      )
    ).toBeInTheDocument();
  });
});
