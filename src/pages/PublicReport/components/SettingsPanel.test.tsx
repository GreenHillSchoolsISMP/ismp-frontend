import { useState } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PUBLIC_SETTINGS,
  LAST_TICKET_KEY,
  readStoredValue,
  type PublicSettings,
} from '../settings';
import { SettingsPanel } from './SettingsPanel';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function renderSettings() {
  const onChange = vi.fn();

  function Harness() {
    const [settings, setSettings] = useState(DEFAULT_PUBLIC_SETTINGS);
    return (
      <SettingsPanel
        settings={settings}
        onChange={(patch) => {
          onChange(patch);
          setSettings((current: PublicSettings) => ({ ...current, ...patch }));
        }}
      />
    );
  }

  render(<Harness />);
  return { onChange };
}

describe('SettingsPanel', () => {
  it('applies Light/Navy and Standard/Large choices', async () => {
    const user = userEvent.setup();
    const { onChange } = renderSettings();

    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Standard' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Navy' }));
    expect(onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Large' }));
    expect(onChange).toHaveBeenCalledWith({ textSize: 'large' });
    expect(screen.getByRole('radio', { name: 'Large' })).toBeChecked();
  });

  it('moves between options with the arrow keys', async () => {
    const user = userEvent.setup();
    const { onChange } = renderSettings();

    screen.getByRole('radio', { name: 'Light' }).focus();
    await user.keyboard('{ArrowRight}');

    expect(onChange).toHaveBeenCalledWith({ appearance: 'navy' });
    expect(screen.getByRole('radio', { name: 'Navy' })).toBeChecked();
  });

  it('forgets the last ticket number and confirms the action', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(LAST_TICKET_KEY, 'INC-20261028-0016');
    renderSettings();

    await user.click(
      screen.getByRole('button', { name: 'Forget my last ticket number' })
    );

    expect(readStoredValue(LAST_TICKET_KEY)).toBeNull();
    expect(screen.getByRole('status')).toHaveTextContent(
      'Last ticket number forgotten.'
    );
  });

  it('has no About section or unrelated settings', () => {
    renderSettings();

    expect(screen.getByRole('group', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Text size' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'About' })).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText('Notifications')).toBeNull();
  });
});
