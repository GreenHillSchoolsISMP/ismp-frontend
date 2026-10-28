import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PUBLIC_SETTINGS,
  PUBLIC_SETTINGS_KEY,
  SETTING_ATTRIBUTES,
  applyPublicSettings,
  clearStoredValue,
  readPageAttributes,
  readPublicSettings,
  readStoredValue,
  restorePageAttributes,
  savePublicSettings,
  type PublicSettings,
} from './settings';

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  const root = document.documentElement;
  root.removeAttribute(SETTING_ATTRIBUTES.appearance);
  root.removeAttribute(SETTING_ATTRIBUTES.textSize);
});

describe('public settings on this device', () => {
  it('opens in Light with the standard text size', () => {
    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(DEFAULT_PUBLIC_SETTINGS).toEqual({
      appearance: 'light',
      textSize: 'standard',
    });
  });

  it('remembers what was chosen', () => {
    const chosen: PublicSettings = {
      appearance: 'navy',
      textSize: 'large',
    };

    savePublicSettings(chosen);

    expect(readPublicSettings()).toEqual(chosen);
    expect(readStoredValue(PUBLIC_SETTINGS_KEY)).toContain('navy');
  });

  it('ignores a value that was edited by hand or half written', () => {
    window.localStorage.setItem(PUBLIC_SETTINGS_KEY, 'not json at all');
    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);

    window.localStorage.setItem(
      PUBLIC_SETTINGS_KEY,
      JSON.stringify({ appearance: 'purple', textSize: 9 })
    );
    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);

    window.localStorage.setItem(
      PUBLIC_SETTINGS_KEY,
      JSON.stringify({ appearance: 'light' })
    );
    expect(readPublicSettings()).toEqual({
      appearance: 'light',
      textSize: 'standard',
    });
  });

  it('falls back to Light for the old "Match my device" choice', () => {
    window.localStorage.setItem(
      PUBLIC_SETTINGS_KEY,
      JSON.stringify({ appearance: 'device', textSize: 'standard', reduceMotion: true })
    );

    expect(readPublicSettings()).toEqual({
      appearance: 'light',
      textSize: 'standard',
    });
  });

  it('keeps working when the browser refuses storage', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });

    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(() => savePublicSettings(DEFAULT_PUBLIC_SETTINGS)).not.toThrow();
    expect(() => clearStoredValue(PUBLIC_SETTINGS_KEY)).not.toThrow();
    expect(readStoredValue(PUBLIC_SETTINGS_KEY)).toBeNull();
  });

  it('clears one stored value and leaves the rest alone', () => {
    window.localStorage.setItem('ismp.public-last-ticket', 'GH-1042');

    clearStoredValue('ismp.public-last-ticket');

    expect(readStoredValue('ismp.public-last-ticket')).toBeNull();
  });
});

describe('applying the public settings to the page', () => {
  const root = document.documentElement;

  it('writes the theme for Light and Navy', () => {
    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, appearance: 'light' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('light');

    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, appearance: 'navy' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('dark');
  });

  it('marks the text size only when it is Large', () => {
    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, textSize: 'large' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.textSize)).toBe('large');

    applyPublicSettings(root, DEFAULT_PUBLIC_SETTINGS);
    expect(root.hasAttribute(SETTING_ATTRIBUTES.textSize)).toBe(false);
  });

  it('puts the page back exactly as it was', () => {
    root.setAttribute(SETTING_ATTRIBUTES.appearance, 'light');
    root.setAttribute(SETTING_ATTRIBUTES.textSize, 'large');
    const before = readPageAttributes(root);

    applyPublicSettings(root, {
      appearance: 'navy',
      textSize: 'standard',
    });
    restorePageAttributes(root, before);

    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('light');
    expect(root.getAttribute(SETTING_ATTRIBUTES.textSize)).toBe('large');
  });
});
