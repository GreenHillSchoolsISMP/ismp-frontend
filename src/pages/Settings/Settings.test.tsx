import {
  render,
  screen,
  fireEvent,
  cleanup,
  within,
} from '@testing-library/react';
import { describe, it, expect, afterEach, beforeEach, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppProviders } from '../../context/AppProviders';
import { FIXTURES, installApiMock } from '../../test/apiMock';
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

/** The Account card, so assertions never match the same text elsewhere on the page. */
function accountCard(): HTMLElement {
  return screen.getByRole('region', { name: 'Account' });
}

describe('Settings — Account card', () => {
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
    expect(card.getByText('Email')).toBeInTheDocument();
    // The address renders as local part + "@domain" so it can only wrap there.
    expect(card.getByTitle('grace.nabwire@greenhill.edu')).toHaveTextContent(
      'grace.nabwire@greenhill.edu'
    );
    expect(card.getByText('@grace.nabwire')).toBeInTheDocument();
    expect(card.getByText('Staff')).toBeInTheDocument();
    expect(card.getByText('Administration')).toBeInTheDocument();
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
    expect(card.queryByText('Email')).not.toBeInTheDocument();
    expect(card.queryByText('Department')).not.toBeInTheDocument();
    expect(card.getByText('Role')).toBeInTheDocument();
    expect(card.getByText('Username')).toBeInTheDocument();
  });
});

describe('Settings — About the system card', () => {
  beforeEach(() => {
    installApiMock();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  function aboutToggle(): HTMLElement {
    return screen.getByRole('button', { name: /About the system/i });
  }

  it('is closed by default and only shows its header', () => {
    renderSettings();

    const toggle = aboutToggle();
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('Version details and legal information.');
    expect(screen.getByText('Application')).not.toBeVisible();
  });

  it('opens and closes when the header is clicked', async () => {
    const user = userEvent.setup();
    renderSettings();

    await user.click(aboutToggle());
    expect(aboutToggle()).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Application')).toBeVisible();
    expect(screen.getByText('Version')).toBeVisible();
    expect(screen.getByText('Build')).toBeVisible();
    expect(screen.getByText('Environment')).toBeVisible();
    expect(screen.getByText('Campus')).toBeVisible();

    await user.click(aboutToggle());
    expect(aboutToggle()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Application')).not.toBeVisible();
  });

  it('links the button to the details with aria-controls', () => {
    renderSettings();

    const controls = aboutToggle().getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls!)).toHaveTextContent(
      'Application'
    );
  });

  it('toggles with the keyboard', async () => {
    const user = userEvent.setup();
    renderSettings();

    aboutToggle().focus();
    await user.keyboard('{Enter}');
    expect(aboutToggle()).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('[Space]');
    expect(aboutToggle()).toHaveAttribute('aria-expanded', 'false');
  });
});
