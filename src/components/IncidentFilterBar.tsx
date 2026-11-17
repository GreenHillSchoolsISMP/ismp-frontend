import { useCallback, useMemo } from 'react';
import { useFilterList } from '../hooks/useFilterList';
import { incidentsToCsv } from '../utils/incidentExport';
import {
  UNASSIGNED,
  filterIncidents,
  hasActiveFilters,
  incidentFilterStore,
  type IncidentFilters,
} from '../utils/incidentFilters';
import type { Incident, Priority, Technician } from '../types';
import { FilterToolbar } from './FilterToolbar';

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];

/** Nobody to pick as an assignee until the real technicians are known. */
const NO_TECHNICIANS: Technician[] = [];

/**
 * `technicians` are the real people the incidents can be assigned to, as the
 * server reports them; the assignee filter offers exactly those.
 */
export const useIncidentList = (
  incidents: Incident[],
  technicians: Technician[] = NO_TECHNICIANS
) => {
  const filter = useCallback(
    (items: Incident[], filters: IncidentFilters) =>
      filterIncidents(items, filters, technicians),
    [technicians]
  );
  const toCsv = useCallback(
    (rows: Incident[]) => incidentsToCsv(rows, technicians),
    [technicians]
  );
  const list = useFilterList({
    items: incidents,
    store: incidentFilterStore,
    filter,
    toCsv,
    filePrefix: 'incidents',
  });
  return { ...list, technicians };
};

export type IncidentList = ReturnType<typeof useIncidentList>;

/** Search, filters, saved filters and export for a list of incidents. */
export const IncidentFilterBar = ({
  list,
  onExported,
}: {
  list: IncidentList;
  onExported?: (count: number) => void;
}) => {
  const { filters, setFilters } = list;
  const departments = useMemo(
    () => [...new Set(list.items.map((incident) => incident.department))].sort(),
    [list.items]
  );
  const set = <K extends keyof IncidentFilters>(key: K, value: IncidentFilters[K]) =>
    setFilters({ ...filters, [key]: value });

  return (
    <FilterToolbar
      scope="incident"
      searchLabel="Search incidents"
      searchPlaceholder="Search by ID, title, department, campus or assignee"
      search={filters.search}
      onSearchChange={(value) => set('search', value)}
      selects={[
        {
          key: 'priority',
          label: 'Priority',
          allLabel: 'All priorities',
          value: filters.priority,
          options: PRIORITIES.map((p) => ({ value: p, label: p })),
          onChange: (value) => set('priority', value as IncidentFilters['priority']),
        },
        {
          key: 'department',
          label: 'Department',
          allLabel: 'All departments',
          value: filters.department,
          options: departments.map((name) => ({ value: name, label: name })),
          onChange: (value) => set('department', value),
        },
        {
          key: 'assignee',
          label: 'Assignee',
          allLabel: 'Everyone',
          value: filters.assignee,
          options: [
            { value: UNASSIGNED, label: 'Unassigned' },
            ...list.technicians.map((t) => ({ value: t.id, label: t.name })),
          ],
          onChange: (value) => set('assignee', value),
        },
      ]}
      escalatedOnly={filters.escalatedOnly}
      onEscalatedChange={(value) => set('escalatedOnly', value)}
      isFiltered={hasActiveFilters(filters)}
      onClear={list.clear}
      savedNames={list.saved.map((item) => item.name)}
      onApplySaved={list.applySaved}
      onSaveFilter={list.saveFilter}
      onDeleteFilter={list.deleteFilter}
      resultCount={list.rows.length}
      onExport={() => {
        const count = list.exportCsv();
        onExported?.(count);
      }}
    />
  );
};
