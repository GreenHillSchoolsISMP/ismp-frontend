import { useMemo, useState } from 'react';
import { downloadCsv } from '../utils/csv';
import { exportFilename } from '../utils/incidentExport';
import type { SavedFilter, SavedFilterStore } from '../utils/savedFilters';

interface FilterListOptions<T, F> {
  items: T[];
  store: SavedFilterStore<F>;
  /** Must keep the same identity between renders (define it at module level). */
  filter: (items: T[], filters: F) => T[];
  toCsv: (rows: T[]) => string;
  filePrefix: string;
}

/** Filter state, saved filters and CSV export for any list of tickets. */
export function useFilterList<T, F>({ items, store, filter, toCsv, filePrefix }: FilterListOptions<T, F>) {
  const [filters, setFilters] = useState<F>(store.defaults);
  const [saved, setSaved] = useState<SavedFilter<F>[]>(store.load);

  const rows = useMemo(() => filter(items, filters), [items, filters, filter]);

  return {
    items,
    rows,
    filters,
    setFilters,
    clear: () => setFilters(store.defaults),
    saved,
    applySaved: (name: string) => {
      const found = saved.find((item) => item.name === name);
      if (found) setFilters(found.filters);
    },
    saveFilter: (name: string) => setSaved((list) => store.save(list, name, filters)),
    deleteFilter: (name: string) => setSaved((list) => store.remove(list, name)),
    /** Downloads the rows on screen and returns how many were written. */
    exportCsv: () => {
      downloadCsv(exportFilename(filePrefix), toCsv(rows));
      return rows.length;
    },
  };
}
