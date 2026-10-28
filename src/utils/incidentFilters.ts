import { DEFAULT_CAMPUS } from '../data/mockData';
import type { Incident, Priority, SlaStatus, Technician } from '../types';
import { createSavedFilterStore } from './savedFilters';

export const UNASSIGNED = 'unassigned';

export interface IncidentFilters {
  search: string;
  sla: 'all' | SlaStatus;
  priority: 'all' | Priority;
  department: 'all' | string;
  /** A technician id, `UNASSIGNED`, or `all`. */
  assignee: 'all' | string;
  escalatedOnly: boolean;
}

export const DEFAULT_FILTERS: IncidentFilters = {
  search: '',
  sla: 'all',
  priority: 'all',
  department: 'all',
  assignee: 'all',
  escalatedOnly: false,
};

export const incidentFilterStore = createSavedFilterStore(
  'ismp.saved-incident-filters',
  DEFAULT_FILTERS
);

export function hasActiveFilters(filters: IncidentFilters): boolean {
  return (Object.keys(DEFAULT_FILTERS) as (keyof IncidentFilters)[]).some(
    (key) => (key === 'search' ? filters.search.trim() !== '' : filters[key] !== DEFAULT_FILTERS[key])
  );
}

export function assigneeName(incident: Incident, technicians: Technician[]): string {
  return technicians.find((t) => t.id === incident.assigneeId)?.name ?? 'Unassigned';
}

/**
 * Every word typed must appear somewhere in the ticket's id, title,
 * description, department, campus or assignee (case does not matter).
 */
function matchesSearch(incident: Incident, search: string, technicians: Technician[]): boolean {
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = [
    incident.id,
    incident.title,
    incident.description,
    incident.department,
    incident.campus ?? DEFAULT_CAMPUS,
    assigneeName(incident, technicians),
  ]
    .join(' ')
    .toLowerCase();
  return words.every((word) => haystack.includes(word));
}

export function filterIncidents(
  incidents: Incident[],
  filters: IncidentFilters,
  technicians: Technician[]
): Incident[] {
  return incidents.filter((incident) => {
    if (filters.sla !== 'all' && incident.sla !== filters.sla) return false;
    if (filters.priority !== 'all' && incident.priority !== filters.priority) return false;
    if (filters.department !== 'all' && incident.department !== filters.department) return false;
    if (filters.escalatedOnly && !incident.escalated) return false;
    if (filters.assignee === UNASSIGNED && incident.assigneeId) return false;
    if (
      filters.assignee !== 'all' &&
      filters.assignee !== UNASSIGNED &&
      incident.assigneeId !== filters.assignee
    ) {
      return false;
    }
    return matchesSearch(incident, filters.search, technicians);
  });
}
