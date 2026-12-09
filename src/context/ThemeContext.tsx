import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

/** What the person picked. "System" means "follow the device". */
export type Theme = 'light' | 'dark' | 'system';

/** What is on screen once "System" has been matched to the device. */
export type ResolvedTheme = 'light' | 'dark';

const STORAGE_KEY = 'ismp.theme';

/**
 * A device nobody has chosen on opens in Light, whatever the device itself is
 * set to. Dark is only ever reached by choosing it, or by choosing System on a
 * device that is in dark mode.
 */
export const DEFAULT_THEME: Theme = 'light';

const THEMES: readonly Theme[] = ['light', 'dark', 'system'];

interface ThemeContextValue {
  /** The choice this device keeps. */
  theme: Theme;
  /** Light or Dark, after System has been matched to the device. */
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function devicePrefersDark(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false;
}

function getInitialTheme(): Theme {
  if (typeof window === 'undefined') return DEFAULT_THEME;

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    // Anything else in storage — including an old "match my device" value that
    // was written without being chosen — reads as Light.
    if (THEMES.includes(stored as Theme)) return stored as Theme;
  } catch {
    /* storage blocked (private mode) — the default still applies */
  }
  return DEFAULT_THEME;
}

function resolveTheme(theme: Theme): ResolvedTheme {
  if (theme !== 'system') return theme;
  return devicePrefersDark() ? 'dark' : 'light';
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [theme, setThemeState] = useState<Theme>(getInitialTheme);
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(theme)
  );

  /** System keeps following the device for as long as it stays chosen. */
  useEffect(() => {
    setResolvedTheme(resolveTheme(theme));

    if (theme !== 'system') return;
    const query = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (!query?.addEventListener) return;

    const followDevice = () =>
      setResolvedTheme(devicePrefersDark() ? 'dark' : 'light');
    query.addEventListener('change', followDevice);
    return () => query.removeEventListener?.('change', followDevice);
  }, [theme]);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);

    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute(
        'content',
        resolvedTheme === 'dark' ? '#0f172a' : '#f4f7fb'
      );
    }
  }, [resolvedTheme]);

  /** The choice is what is kept, so System survives a reload as System. */
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      /* storage unavailable (private mode) — theme still works for the session */
    }
  }, [theme]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);

  const toggleTheme = useCallback(
    () => setThemeState(resolvedTheme === 'dark' ? 'light' : 'dark'),
    [resolvedTheme]
  );

  const value = useMemo(
    () => ({ theme, resolvedTheme, setTheme, toggleTheme }),
    [theme, resolvedTheme, setTheme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used inside a <ThemeProvider>');
  }
  return context;
}
