import { useCallback, useEffect, useRef, useState } from 'react';
import { version as packageVersion } from '../../../package.json';

/**
 * The settings the public page keeps on this device: how it looks, how big the
 * text is, and whether it is allowed to move. Nothing here is sent to the
 * server, and every read or write is guarded, because a browser can refuse
 * storage in a private window and the page still has to work.
 */

/** "Navy" is the dark palette that brand.css already defines. */
export type PublicAppearance = 'light' | 'navy' | 'device';

export type PublicTextSize = 'standard' | 'large';

export interface PublicSettings {
  appearance: PublicAppearance;
  textSize: PublicTextSize;
  /** true or false once chosen; null while it follows the device. */
  reduceMotion: boolean | null;
}

/** A fresh visit follows the device and keeps the standard text size. */
export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  appearance: 'device',
  textSize: 'standard',
  reduceMotion: null,
};

export const PUBLIC_SETTINGS_KEY = 'ismp.public-settings';

/** Where "recently used categories" and the last ticket number are kept. */
export const RECENT_CATEGORIES_KEY = 'ismp.public-recent-categories';
export const LAST_TICKET_KEY = 'ismp.public-last-ticket';

export const PUBLIC_APP_NAME = 'GreenHill Schools ISMP';

/** The number in package.json, so the About section never drifts from the build. */
export const PUBLIC_APP_VERSION = packageVersion;

/** The attributes the settings put on <html>, where the CSS picks them up. */
export const SETTING_ATTRIBUTES = {
  appearance: 'data-theme',
  textSize: 'data-text-size',
  reduceMotion: 'data-reduce-motion',
} as const;

/** Navy reuses the dark tokens; brand.css has no separate navy palette. */
const THEME_VALUES: Record<Exclude<PublicAppearance, 'device'>, string> = {
  light: 'light',
  navy: 'dark',
};

const APPEARANCES: readonly PublicAppearance[] = ['light', 'navy', 'device'];
const TEXT_SIZES: readonly PublicTextSize[] = ['standard', 'large'];

function isAppearance(value: unknown): value is PublicAppearance {
  return APPEARANCES.includes(value as PublicAppearance);
}

function isTextSize(value: unknown): value is PublicTextSize {
  return TEXT_SIZES.includes(value as PublicTextSize);
}

/** Storage can be missing or blocked; either way the page carries on. */
function storage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readStoredValue(key: string): string | null {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

export function clearStoredValue(key: string): void {
  try {
    storage()?.removeItem(key);
  } catch {
    // Nothing was stored on a device that refuses storage.
  }
}

/** Whatever was saved, made safe: a half-written or hand-edited value is ignored. */
function normalise(raw: unknown): PublicSettings {
  const source = (raw !== null && typeof raw === 'object' ? raw : {}) as Record<
    string,
    unknown
  >;

  return {
    appearance: isAppearance(source.appearance)
      ? source.appearance
      : DEFAULT_PUBLIC_SETTINGS.appearance,
    textSize: isTextSize(source.textSize)
      ? source.textSize
      : DEFAULT_PUBLIC_SETTINGS.textSize,
    reduceMotion:
      typeof source.reduceMotion === 'boolean' ? source.reduceMotion : null,
  };
}

export function readPublicSettings(): PublicSettings {
  const raw = readStoredValue(PUBLIC_SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_PUBLIC_SETTINGS };

  try {
    return normalise(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_PUBLIC_SETTINGS };
  }
}

export function savePublicSettings(settings: PublicSettings): void {
  try {
    storage()?.setItem(PUBLIC_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Out of quota or blocked: the choices still hold for this visit.
  }
}

/** True when the device itself asks for less movement. */
export function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

/** The choice if there is one, otherwise what the device asked for. */
export function resolvesToReducedMotion(settings: PublicSettings): boolean {
  return settings.reduceMotion ?? prefersReducedMotion();
}

export interface PageSettingsAttributes {
  appearance: string | null;
  textSize: string | null;
  reduceMotion: string | null;
}

function setOrRemove(root: HTMLElement, name: string, value: string | null): void {
  if (value === null) root.removeAttribute(name);
  else root.setAttribute(name, value);
}

export function readPageAttributes(root: HTMLElement): PageSettingsAttributes {
  return {
    appearance: root.getAttribute(SETTING_ATTRIBUTES.appearance),
    textSize: root.getAttribute(SETTING_ATTRIBUTES.textSize),
    reduceMotion: root.getAttribute(SETTING_ATTRIBUTES.reduceMotion),
  };
}

/** Changes the look of the page straight away; no reload, no flash. */
export function applyPublicSettings(root: HTMLElement, settings: PublicSettings): void {
  setOrRemove(
    root,
    SETTING_ATTRIBUTES.appearance,
    settings.appearance === 'device' ? null : THEME_VALUES[settings.appearance]
  );
  setOrRemove(
    root,
    SETTING_ATTRIBUTES.textSize,
    settings.textSize === 'large' ? 'large' : null
  );
  setOrRemove(
    root,
    SETTING_ATTRIBUTES.reduceMotion,
    resolvesToReducedMotion(settings) ? 'on' : null
  );
}

/** Puts back what the page had before the settings touched it. */
export function restorePageAttributes(
  root: HTMLElement,
  attributes: PageSettingsAttributes
): void {
  setOrRemove(root, SETTING_ATTRIBUTES.appearance, attributes.appearance);
  setOrRemove(root, SETTING_ATTRIBUTES.textSize, attributes.textSize);
  setOrRemove(root, SETTING_ATTRIBUTES.reduceMotion, attributes.reduceMotion);
}

export interface PublicSettingsControls {
  settings: PublicSettings;
  /** Changes one or more settings; the look and the storage follow at once. */
  change: (patch: Partial<PublicSettings>) => void;
}

/**
 * Reads the saved settings when the page opens, applies them to <html> and
 * saves every change. The attributes it changed are put back when the public
 * page closes, so the staff pages never inherit the public look.
 */
export function usePublicSettings(): PublicSettingsControls {
  const [settings, setSettings] = useState<PublicSettings>(readPublicSettings);
  const before = useRef<PageSettingsAttributes | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    before.current = readPageAttributes(root);

    return () => {
      const previous = before.current;
      if (previous) restorePageAttributes(root, previous);
    };
  }, []);

  useEffect(() => {
    applyPublicSettings(document.documentElement, settings);
    savePublicSettings(settings);
  }, [settings]);

  const change = useCallback((patch: Partial<PublicSettings>) => {
    setSettings((current) => ({ ...current, ...patch }));
  }, []);

  return { settings, change };
}
