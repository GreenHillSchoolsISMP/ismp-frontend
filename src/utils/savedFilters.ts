export interface SavedFilter<F> {
  name: string;
  filters: F;
}

export interface SavedFilterStore<F> {
  /** What a filter with nothing set looks like. */
  defaults: F;
  load: () => SavedFilter<F>[];
  save: (list: SavedFilter<F>[], name: string, filters: F) => SavedFilter<F>[];
  remove: (list: SavedFilter<F>[], name: string) => SavedFilter<F>[];
}

export const MAX_NAME_LENGTH = 40;

/** Each kind of list keeps its own saved filters under its own storage key. */
export function createSavedFilterStore<F extends object>(
  storageKey: string,
  defaults: F
): SavedFilterStore<F> {
  const persist = (list: SavedFilter<F>[]) => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(list));
    } catch {
      /* the list still works for this session */
    }
  };

  return {
    defaults,

    load() {
      try {
        const raw = window.localStorage.getItem(storageKey);
        const parsed: unknown = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) return [];
        // Fill any field an older save did not have.
        return parsed
          .filter(
            (item): item is SavedFilter<F> =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.name === 'string' &&
              typeof item.filters === 'object' &&
              item.filters !== null
          )
          .map((item) => ({ name: item.name, filters: { ...defaults, ...item.filters } }));
      } catch {
        return [];
      }
    },

    /** Saving under a name that already exists replaces that filter. */
    save(list, name, filters) {
      const clean = name.trim().slice(0, MAX_NAME_LENGTH);
      if (!clean) return list;
      const lower = clean.toLowerCase();
      const next = [
        ...list.filter((item) => item.name.toLowerCase() !== lower),
        { name: clean, filters },
      ];
      persist(next);
      return next;
    },

    remove(list, name) {
      const next = list.filter((item) => item.name !== name);
      persist(next);
      return next;
    },
  };
}
