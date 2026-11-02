import { useSyncExternalStore } from 'react';

/**
 * A tiny localStorage-backed list shared across tabs and components, until
 * these records come from the backend. `isItem` drops anything that does not
 * match the expected shape so a corrupted entry can never crash a page.
 */
export function createLocalStore<T>(
  storageKey: string,
  isItem: (value: unknown) => value is T
) {
  const listeners = new Set<() => void>();
  let items: T[] | undefined;

  const load = (): T[] => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(isItem) : [];
    } catch {
      return [];
    }
  };

  const getSnapshot = (): T[] => (items ??= load());

  const notify = () => listeners.forEach((listener) => listener());

  const onStorage = (event: StorageEvent) => {
    if (event.key !== storageKey && event.key !== null) return;
    items = undefined;
    notify();
  };

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    if (listeners.size === 1 && typeof window !== 'undefined') {
      window.addEventListener('storage', onStorage);
    }
    return () => {
      listeners.delete(listener);
      if (listeners.size === 0 && typeof window !== 'undefined') {
        window.removeEventListener('storage', onStorage);
      }
    };
  };

  return {
    useItems: (): T[] => useSyncExternalStore(subscribe, getSnapshot, () => []),
    /** Replaces the stored list; throws when the device refuses to save it. */
    save(next: T[]): void {
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        throw new Error('Could not save this change on this device.');
      }
      items = next;
      notify();
    },
    getSnapshot,
  };
}

export const newRecordId = (): string =>
  `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;
