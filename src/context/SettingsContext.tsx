import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { fetchProfileSettings, updateProfileSettings } from '../api/ismp';
import type { ProfileDto, SettingsUpdate } from '../api/types';
import { useOptionalUser } from './UserContext';

const STORAGE_KEY = 'ismp.settings';

export interface AppSettings {
  /** Notifications */
  notifyTicketUpdates: boolean;
  notifyReminders: boolean;
  /** Appearance */
  reduceMotion: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  notifyTicketUpdates: true,
  notifyReminders: true,
  reduceMotion: false,
};

/** camelCase (UI) → snake_case (`GET/PATCH /profile/settings/`). */
const SETTINGS_TO_API: Record<keyof AppSettings, keyof SettingsUpdate> = {
  notifyTicketUpdates: 'notify_ticket_updates',
  notifyReminders: 'notify_reminders',
  reduceMotion: 'reduce_motion',
};

interface SettingsContextValue {
  settings: AppSettings;
  /** The raw backend payload the settings screen reads its facts from. */
  dto: ProfileDto | null;
  isLoading: boolean;
  isSaving: boolean;
  /** Set when the last backend call failed; the local data stays usable. */
  syncError: string | null;
  /** Updates locally straight away, then persists to the backend. */
  updateSettings: (patch: Partial<AppSettings>) => void;
  /** Awaits the backend write — use when the caller needs confirmation. */
  saveSettings: (patch: Partial<AppSettings>) => Promise<boolean>;
  /**
   * Away state is not a device preference: it belongs to the person and the
   * server reads it when a signature is called for, so it is kept apart from
   * the cached settings and written on its own.
   */
  isAway: boolean;
  awayUntil: string | null;
  saveAway: (isAway: boolean, awayUntil?: string | null) => Promise<boolean>;
  resetSettings: () => void;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

function readStoredSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<Record<string, unknown>>;
    // Only known keys are kept, so a removed preference is not carried over.
    const stored = { ...DEFAULT_SETTINGS };
    (Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[]).forEach((key) => {
      const value = parsed[key];
      if (typeof value === 'boolean') stored[key] = value;
    });
    return stored;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** The subset of `ProfileDto` that belongs to the settings screen. */
export function dtoToSettings(dto: ProfileDto): AppSettings {
  return {
    notifyTicketUpdates: dto.notify_ticket_updates,
    notifyReminders: dto.notify_reminders,
    reduceMotion: dto.reduce_motion,
  };
}

function settingsToPatch(patch: Partial<AppSettings>): SettingsUpdate {
  const body: SettingsUpdate = {};
  (Object.keys(patch) as (keyof AppSettings)[]).forEach((key) => {
    const value = patch[key];
    if (value === undefined) return;
    const apiKey = SETTINGS_TO_API[key];
    // Every mapped field is a boolean on the API side.
    (body as Record<string, boolean>)[apiKey] = value;
  });
  return body;
}

function messageFor(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: string } } })
    ?.response?.data?.detail;
  return typeof detail === 'string' ? detail : fallback;
}

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [settings, setSettings] = useState<AppSettings>(readStoredSettings);
  const [dto, setDto] = useState<ProfileDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      /* ignore storage failures */
    }
  }, [settings]);

  /**
   * "Reduce motion" is a promise the whole app has to keep, not one screen, so
   * it marks <html> and index.css turns every animation and transition off.
   * The operating system's own preference is honoured separately, in CSS.
   */
  useEffect(() => {
    document.documentElement.classList.toggle(
      'reduce-motion',
      settings.reduceMotion
    );
  }, [settings.reduceMotion]);

  /**
   * Notification and appearance preferences live on the
   * profile, so this re-reads that one row. Failing here is not fatal: the
   * local copy stays in place and the screen keeps working offline.
   */
  const refresh = useCallback(async () => {
    setIsLoading(true);
    try {
      const nextDto = await fetchProfileSettings();
      setDto(nextDto);
      setSettings(dtoToSettings(nextDto));
      setSyncError(null);
    } catch (error) {
      setSyncError(
        messageFor(error, 'Could not reach the server. Showing saved data.')
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * Who is signed in decides whether there is anything to read: before the
   * session is confirmed this asks for nothing, so opening the app makes no
   * request but the session check itself. Once the session is real the
   * preferences are read once and kept for the rest of the visit.
   */
  const user = useOptionalUser();
  const signedIn = user ? user.isLoggedIn : true;
  const loaded = useRef(false);

  useEffect(() => {
    if (!signedIn || loaded.current) return;
    loaded.current = true;
    void refresh();
  }, [refresh, signedIn]);

  const saveSettings = useCallback(async (patch: Partial<AppSettings>) => {
    setIsSaving(true);
    try {
      const nextDto = await updateProfileSettings(settingsToPatch(patch));
      setDto(nextDto);
      setSettings(dtoToSettings(nextDto));
      setSyncError(null);
      return true;
    } catch (error) {
      setSyncError(messageFor(error, 'Could not save your preferences.'));
      return false;
    } finally {
      setIsSaving(false);
    }
  }, []);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
      void saveSettings(patch);
    },
    [saveSettings]
  );

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
    void saveSettings(DEFAULT_SETTINGS);
  }, [saveSettings]);

  /**
   * Nobody keeps a return date without being away, so turning the switch off
   * clears it: the backend enforces the same rule.
   */
  const saveAway = useCallback(
    async (away: boolean, until: string | null = null) => {
      setIsSaving(true);
      try {
        const nextDto = await updateProfileSettings({
          is_away: away,
          away_until: away ? until || null : null,
        });
        setDto(nextDto);
        setSyncError(null);
        return true;
      } catch (error) {
        setSyncError(messageFor(error, 'Could not save your availability.'));
        return false;
      } finally {
        setIsSaving(false);
      }
    },
    []
  );

  const isAway = Boolean(dto?.is_away);
  const awayUntil = dto?.away_until ?? null;

  const value = useMemo(
    () => ({
      settings,
      dto,
      isLoading,
      isSaving,
      syncError,
      updateSettings,
      saveSettings,
      isAway,
      awayUntil,
      saveAway,
      resetSettings,
      refresh,
    }),
    [
      settings,
      dto,
      isLoading,
      isSaving,
      syncError,
      updateSettings,
      saveSettings,
      isAway,
      awayUntil,
      saveAway,
      resetSettings,
      refresh,
    ]
  );

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
};

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error('useSettings must be used inside a <SettingsProvider>');
  }
  return context;
}

/**
 * For shared chrome that is also drawn outside the provider (the header's
 * account menu in a bare test render): no provider means no preferences, and
 * the caller leaves those controls out rather than failing.
 */
export function useOptionalSettings(): SettingsContextValue | null {
  return useContext(SettingsContext) ?? null;
}
