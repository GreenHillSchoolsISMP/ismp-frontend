import { useState, type ComponentProps } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PUBLIC_SETTINGS,
  LAST_TICKET_KEY,
  PUBLIC_APP_NAME,
  PUBLIC_APP_VERSION,
  readStoredValue,
  type PublicSettings,
} from '../settings';
import { SettingsScreen } from './SettingsScreen';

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

  it('holds the sections in order', () => {
    renderScreen();

    const headings = screen
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(['About']);
    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Text size' })).toBeInTheDocument();
  });

  it('leaves out the notification and motion settings', () => {
    renderScreen();

    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('Notifications')).toBeNull();
    expect(screen.queryByText('Data on this device')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear recently used categories' })).toBeNull();
    expect(screen.queryByLabelText('Ticket number')).toBeNull();
  });

  it('offers Light and Navy, opening in Light', async () => {
    const user = userEvent.setup();
    const handlers = renderScreen();

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Navy' })).not.toBeChecked();
    expect(screen.queryByRole('radio', { name: 'Match my device' })).toBeNull();

    await user.click(screen.getByRole('radio', { name: 'Navy' }));

    expect(handlers.onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Light' })).not.toBeChecked();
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

    screen.getByRole('radio', { name: 'Light' }).focus();
    await user.keyboard('{ArrowRight}');

    expect(handlers.onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('forgets the last ticket number and says so', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(LAST_TICKET_KEY, 'INC-20261028-0016');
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
