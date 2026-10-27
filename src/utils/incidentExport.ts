import { DEFAULT_CAMPUS } from '../data/mockData';
import type { Incident, Technician } from '../types';
import { toCsv } from './csv';
import { assigneeName } from './incidentFilters';

export const EXPORT_HEADERS = [
  'ID',
  'Title',
  'Description',
  'Department',
  'Campus',
  'Priority',
  'SLA status',
  'Opened',
  'Resolution target',
  'Assignee',
  'Escalated',
];

/** One row per incident, in the order they are shown on screen. */
export function incidentsToCsv(incidents: Incident[], technicians: Technician[]): string {
  return toCsv([
    EXPORT_HEADERS,
    ...incidents.map((incident) => [
      incident.id,
      incident.title.trim(),
      incident.description ?? '',
      incident.department,
      incident.campus ?? DEFAULT_CAMPUS,
      incident.priority,
      incident.sla,
      incident.opened,
      incident.resolutionTarget ?? '',
      assigneeName(incident, technicians),
      incident.escalated ? 'Yes' : 'No',
    ]),
  ]);
}

export function exportFilename(prefix = 'incidents', date = new Date()): string {
  return `${prefix}-${date.toISOString().slice(0, 10)}.csv`;
}
