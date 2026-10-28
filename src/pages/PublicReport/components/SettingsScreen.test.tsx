import { useState, type ComponentProps } from 'react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getPublicNotificationSettings,
  savePublicNotificationSettings,
  trackPublicReport,
} from '../../../api/publicReport';
import { NOTIFICATIONS_SOON_MESSAGE } from '../notifications';
import {
  DEFAULT_PUBLIC_SETTINGS,
  LAST_TICKET_KEY,
  PUBLIC_APP_NAME,
  PUBLIC_APP_VERSION,
  RECENT_CATEGORIES_KEY,
  readStoredValue,
  type PublicSettings,
} from '../settings';
import { SettingsScreen } from './SettingsScreen';

vi.mock('../../../api/publicReport', () => ({
  getPublicNotificationSettings: vi.fn(),
  savePublicNotificationSettings: vi.fn(),
  trackPublicReport: vi.fn(),
}));

type Props = ComponentProps<typeof SettingsScreen>;

/** The screen is a controlled view, so the harness plays the page around it. */
function renderScreen(overrides: Partial<Props> = {}) {
  const handlers = {
    onChange: vi.fn(),
    onOpenInfo: vi.fn(),
    onHome: vi.fn(),
  };
  const start = overrides.settings ?? DEFAULT_PUBLIC_SETTINGS;

  function Harness() {
    const [settings, setSettings] = useState<PublicSettings>(start);
    return (
      <SettingsScreen
        settings={settings}
        onChange={(patch) => {
          handlers.onChange(patch);
          setSettings((current) => ({ ...current, ...patch }));
        }}
        onOpenInfo={handlers.onOpenInfo}
        onHome={handlers.onHome}
        identity={overrides.identity ?? null}
        lockedUntil={overrides.lockedUntil ?? 0}
        onConfirmIdentity={vi.fn()}
        onStartAgain={vi.fn()}
        onAttemptFailed={vi.fn()}
        onAttemptMatched={vi.fn()}
        onUnlock={vi.fn()}
      />
    );
  }

  render(<Harness />);
  return handlers;
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('SettingsScreen', () => {
  it('heads the panel and offers the way home', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByRole('heading', { level: 2, name: 'Settings' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Home/ }));

    expect(handlers.onHome).toHaveBeenCalledTimes(1);
  });

  it('holds the six sections in order', () => {
    renderScreen();

    const headings = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(['Notifications', 'Data on this device', 'About']);
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Text size' })).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Reduce motion' })).toBeInTheDocument();
  });

  it('offers Light, Navy and Match my device, following the device to start', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Navy' })).not.toBeChecked();
    expect(screen.getByRole('radio', { name: 'Match my device' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Navy' }));

    expect(handlers.onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Match my device' })).not.toBeChecked();
  });

  it('offers Standard and Large text', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Large' }));

    expect(handlers.onChange).toHaveBeenCalledWith({ textSize: 'large' });
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked();
  });

  it('moves between the answers of one section with the arrow keys', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    screen.getByRole('radio', { name: 'Match my device' }).focus();
    await user.keyboard('{ArrowLeft}');

    expect(handlers.onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('turns reduce motion on and off, following the device until asked', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByRole('switch', { name: 'Reduce motion' })).not.toBeChecked();

    await user.click(screen.getByRole('switch', { name: 'Reduce motion' }));

    expect(handlers.onChange).toHaveBeenCalledWith({ reduceMotion: true });
    expect(screen.getByRole('switch', { name: 'Reduce motion' })).toBeChecked();
  });

  it('starts with reduce motion on when the device asks for it', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));

    renderScreen();

    expect(screen.getByRole('switch', { name: 'Reduce motion' })).toBeChecked();
  });

  it('keeps the notification switches behind the coming-soon note', async () => {
    const user = userEvent.setup();
    renderScreen();

    const heading = screen.getByRole('heading', { level: 3, name: 'Notifications' });
    const section = heading.parentElement as HTMLElement;

    expect(within(section).getByText(NOTIFICATIONS_SOON_MESSAGE)).toBeInTheDocument();
    expect(within(section).queryByRole('switch')).toBeNull();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();

    await user.click(screen.getByRole('switch', { name: 'Reduce motion' }));

    expect(trackPublicReport).not.toHaveBeenCalled();
    expect(getPublicNotificationSettings).not.toHaveBeenCalled();
    expect(savePublicNotificationSettings).not.toHaveBeenCalled();
  });

  it('clears the recently used categories and says so', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(RECENT_CATEGORIES_KEY, '["security"]');
    renderScreen();

    await user.click(
      screen.getByRole('button', { name: 'Clear recently used categories' })
    );

    expect(readStoredValue(RECENT_CATEGORIES_KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Recently used categories cleared.'
    );
  });

  it('forgets the last ticket number and says so', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(LAST_TICKET_KEY, 'GH-1042');
    renderScreen();

    await user.click(screen.getByRole('button', { name: 'Forget my last ticket number' }));

    expect(readStoredValue(LAST_TICKET_KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent('Last ticket number forgotten.');
  });

  it('names the app and its version, and links to the menu sections', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByText(PUBLIC_APP_NAME)).toBeInTheDocument();
    expect(screen.getByText(`Version ${PUBLIC_APP_VERSION}`)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Your privacy' }));
    expect(handlers.onOpenInfo).toHaveBeenCalledWith('privacy');

    await user.click(screen.getByRole('button', { name: 'Questions' }));
    expect(handlers.onOpenInfo).toHaveBeenCalledWith('faq');
  });
});
