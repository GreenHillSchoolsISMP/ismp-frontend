import { useCallback, useMemo } from 'react';
import { useFilterList } from '../hooks/useFilterList';
import { UNASSIGNED } from '../utils/incidentFilters';
import {
  filterTickets,
  hasActiveTicketFilters,
  ticketFilterStore,
  ticketsToCsv,
  type TicketFilters,
} from '../utils/ticketFilters';
import type { Priority, RecentTicket, RecentTicketStatus, Technician } from '../types';
import { FilterToolbar } from './FilterToolbar';

const PRIORITIES: Priority[] = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES: RecentTicketStatus[] = ['Pending', 'Reopened', 'In Progress', 'Resolved', 'Closed'];

/** Nobody to pick as an assignee until the real technicians are known. */
const NO_TECHNICIANS: Technician[] = [];

export const useTicketList = (
  tickets: RecentTicket[],
  technicians: Technician[] = NO_TECHNICIANS
) => {
  const filter = useCallback(
    (items: RecentTicket[], filters: TicketFilters) =>
      filterTickets(items, filters, technicians),
    [technicians]
  );
  const toCsv = useCallback(
    (rows: RecentTicket[]) => ticketsToCsv(rows, technicians),
    [technicians]
  );
  const list = useFilterList({
    items: tickets,
    store: ticketFilterStore,
    filter,
    toCsv,
    filePrefix: 'tickets',
  });
  return { ...list, technicians };
};

export type TicketList = ReturnType<typeof useTicketList>;

/** Search, filters, saved filters and export for recent tickets. */
export const TicketFilterBar = ({
  list,
  onExported,
}: {
  list: TicketList;
  onExported?: (count: number) => void;
}) => {
  const { filters, setFilters } = list;
  const departments = useMemo(
    () => [...new Set(list.items.map((ticket) => ticket.department))].sort(),
    [list.items]
  );
  const campuses = useMemo(
    () => [...new Set(list.items.map((ticket) => ticket.campus))].sort(),
    [list.items]
  );
  const set = <K extends keyof TicketFilters>(key: K, value: TicketFilters[K]) =>
    setFilters({ ...filters, [key]: value });

  return (
    <FilterToolbar
      scope="ticket"
      searchLabel="Search tickets"
      searchPlaceholder="Search by ID, title, department, campus, reporter or assignee"
      search={filters.search}
      onSearchChange={(value) => set('search', value)}
      selects={[
        {
          key: 'status',
          label: 'Status',
          allLabel: 'All statuses',
          value: filters.status,
          options: STATUSES.map((s) => ({ value: s, label: s })),
          onChange: (value) => set('status', value as TicketFilters['status']),
        },
        {
          key: 'priority',
          label: 'Priority',
          allLabel: 'All priorities',
          value: filters.priority,
          options: PRIORITIES.map((p) => ({ value: p, label: p })),
          onChange: (value) => set('priority', value as TicketFilters['priority']),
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
          key: 'campus',
          label: 'Campus',
          allLabel: 'All campuses',
          value: filters.campus,
          options: campuses.map((name) => ({ value: name, label: name })),
          onChange: (value) => set('campus', value),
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
      isFiltered={hasActiveTicketFilters(filters)}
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
