import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PUBLIC_SETTINGS,
  PUBLIC_SETTINGS_KEY,
  SETTING_ATTRIBUTES,
  applyPublicSettings,
  clearStoredValue,
  prefersReducedMotion,
  readPageAttributes,
  readPublicSettings,
  readStoredValue,
  resolvesToReducedMotion,
  restorePageAttributes,
  savePublicSettings,
  type PublicSettings,
} from './settings';

/** Makes the device itself ask for less movement. */
function deviceWantsLessMotion(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches, media: query }));
}

afterEach(() => {
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  const root = document.documentElement;
  root.removeAttribute(SETTING_ATTRIBUTES.appearance);
  root.removeAttribute(SETTING_ATTRIBUTES.textSize);
  root.removeAttribute(SETTING_ATTRIBUTES.reduceMotion);
});

describe('public settings on this device', () => {
  it('opens with the device theme, standard text and the device’s motion', () => {
    deviceWantsLessMotion(false);

    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(DEFAULT_PUBLIC_SETTINGS).toEqual({
      appearance: 'device',
      textSize: 'standard',
      reduceMotion: null,
    });
    expect(prefersReducedMotion()).toBe(false);
  });

  it('remembers what was chosen', () => {
    const chosen: PublicSettings = {
      appearance: 'navy',
      textSize: 'large',
      reduceMotion: true,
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
      JSON.stringify({ appearance: 'purple', textSize: 9, reduceMotion: 'yes' })
    );
    expect(readPublicSettings()).toEqual(DEFAULT_PUBLIC_SETTINGS);

    window.localStorage.setItem(
      PUBLIC_SETTINGS_KEY,
      JSON.stringify({ appearance: 'light' })
    );
    expect(readPublicSettings()).toEqual({
      appearance: 'light',
      textSize: 'standard',
      reduceMotion: null,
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

  it('writes the theme for Light and Navy and clears it for Match my device', () => {
    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, appearance: 'light' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('light');

    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, appearance: 'navy' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('dark');

    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, appearance: 'device' });
    expect(root.hasAttribute(SETTING_ATTRIBUTES.appearance)).toBe(false);
  });

  it('marks the text size only when it is Large', () => {
    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, textSize: 'large' });
    expect(root.getAttribute(SETTING_ATTRIBUTES.textSize)).toBe('large');

    applyPublicSettings(root, DEFAULT_PUBLIC_SETTINGS);
    expect(root.hasAttribute(SETTING_ATTRIBUTES.textSize)).toBe(false);
  });

  it('turns motion off when it is chosen or when the device asks for it', () => {
    deviceWantsLessMotion(false);
    expect(resolvesToReducedMotion(DEFAULT_PUBLIC_SETTINGS)).toBe(false);

    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, reduceMotion: true });
    expect(root.getAttribute(SETTING_ATTRIBUTES.reduceMotion)).toBe('on');

    deviceWantsLessMotion(true);
    expect(resolvesToReducedMotion(DEFAULT_PUBLIC_SETTINGS)).toBe(true);
    applyPublicSettings(root, DEFAULT_PUBLIC_SETTINGS);
    expect(root.getAttribute(SETTING_ATTRIBUTES.reduceMotion)).toBe('on');

    deviceWantsLessMotion(true);
    applyPublicSettings(root, { ...DEFAULT_PUBLIC_SETTINGS, reduceMotion: false });
    expect(root.hasAttribute(SETTING_ATTRIBUTES.reduceMotion)).toBe(false);
  });

  it('puts the page back exactly as it was', () => {
    root.setAttribute(SETTING_ATTRIBUTES.appearance, 'light');
    root.setAttribute(SETTING_ATTRIBUTES.textSize, 'large');
    const before = readPageAttributes(root);

    applyPublicSettings(root, {
      appearance: 'navy',
      textSize: 'standard',
      reduceMotion: true,
    });
    restorePageAttributes(root, before);

    expect(root.getAttribute(SETTING_ATTRIBUTES.appearance)).toBe('light');
    expect(root.getAttribute(SETTING_ATTRIBUTES.textSize)).toBe('large');
    expect(root.hasAttribute(SETTING_ATTRIBUTES.reduceMotion)).toBe(false);
  });
});
