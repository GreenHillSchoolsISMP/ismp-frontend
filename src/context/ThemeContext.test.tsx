import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ThemeProvider, useTheme } from './ThemeContext';

/** A device that is (or is not) in dark mode, as the browser reports it. */
function stubDeviceDarkMode(dark: boolean) {
  const listeners = new Set<() => void>();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: dark && query.includes('prefers-color-scheme: dark'),
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) =>
      listeners.delete(listener),
    dispatchEvent: vi.fn(),
  }));
  return {
    /** The device switches to dark mode while the page is open. */
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((listener) => listener());
    },
  };
}

const Probe: React.FC = () => {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <>
      <span data-testid="choice">{theme}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button type="button" onClick={() => setTheme('system')}>
        System
      </button>
      <button type="button" onClick={() => setTheme('dark')}>
        Dark
      </button>
    </>
  );
};

function renderTheme() {
  return render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>
  );
}

describe('ThemeContext', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('opens in Light when nothing has been saved, even on a dark device', () => {
    stubDeviceDarkMode(true);
    renderTheme();

    expect(screen.getByTestId('choice')).toHaveTextContent('light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
  });

  it('keeps the theme saved on this device', () => {
    stubDeviceDarkMode(false);
    window.localStorage.setItem('ismp.theme', 'dark');
    renderTheme();

    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
  });

  it('ignores a value it does not recognise', () => {
    stubDeviceDarkMode(true);
    window.localStorage.setItem('ismp.theme', 'sepia');
    renderTheme();

    expect(screen.getByTestId('choice')).toHaveTextContent('light');
  });

  it('follows the device while System is chosen, and stops when it is not', async () => {
    const device = stubDeviceDarkMode(false);
    const user = userEvent.setup();
    renderTheme();

    await user.click(screen.getByRole('button', { name: 'System' }));
    expect(screen.getByTestId('resolved')).toHaveTextContent('light');
    expect(window.localStorage.getItem('ismp.theme')).toBe('system');

    // The device turns dark while the page is open.
    act(() => device.setDark(true));
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

    // A chosen theme no longer follows the device.
    await user.click(screen.getByRole('button', { name: 'Dark' }));
    act(() => device.setDark(false));
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
  });
});
