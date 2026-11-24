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
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { FIXTURES, installApiMock } from '../../test/apiMock';
import { apiClient } from '../../api/client';
import { Settings } from './Settings';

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
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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
    expect(card.getByRole('button', { name: 'Edit profile' })).toBeInTheDocument();
  });

  it('opens the profile page from Edit profile', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppProviders>
          <Routes>
            <Route path="/settings" element={<Settings />} />
            <Route path="/profile" element={<p>Profile page</p>} />
          </Routes>
        </AppProviders>
      </MemoryRouter>
    );

    await user.click(screen.getByRole('button', { name: 'Edit profile' }));
    expect(screen.getByText('Profile page')).toBeInTheDocument();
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
      'Help and feedback',
      'About the system',
      'Restore default settings',
      'Log out',
    ]) {
      expect(item(new RegExp(`^${name}`))).toBeInTheDocument();
    }
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText('Application')).not.toBeInTheDocument();
  });

  it('shows a short note on the right of the list items that have one', () => {
    renderSettings();

    expect(item(/^Appearance/)).toHaveTextContent('Light');
    expect(item(/^Notifications/)).toHaveTextContent('3 of 3 on');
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
    expect(workspace.getByRole('button', { name: /^Help and feedback/ })).toBeInTheDocument();
    expect(workspace.getByRole('button', { name: /^About the system/ })).toBeInTheDocument();
    // Staff cannot see the catalogue, and the heading still stands for the rest.
    expect(workspace.queryByRole('button', { name: /^Catalogue/ })).not.toBeInTheDocument();

    const account = groupOf('Account');
    expect(
      account.getByRole('button', { name: /^Restore default settings/ })
    ).toBeInTheDocument();
    expect(account.getByRole('button', { name: 'Log out' })).toBeInTheDocument();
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
      expect(item(/^Notifications/)).toHaveTextContent('2 of 3 on')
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
      expect(item(/^Notifications/)).toHaveTextContent('2 of 3 on')
    );

    await user.click(item(/^Restore default settings/));

    await waitFor(() =>
      expect(item(/^Notifications/)).toHaveTextContent('3 of 3 on')
    );
    expect(screen.getByRole('status')).toHaveTextContent('Default settings restored.');
  });
});
