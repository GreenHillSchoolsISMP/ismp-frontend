import type { ResourceRow, ResourceType } from '../../api/resources';
import { csvCell } from '../TeamWorkload/workloadFormat';

/** The pill on a resource's card: what a person most needs to know at a glance. */
export function resourceStatus(row: ResourceRow): { label: string; tone: 'ok' | 'warn' | 'full' | 'muted' } {
  if (!row.is_active) return { label: 'Retired', tone: 'muted' };
  const usable = row.total - row.under_repair;
  if (row.total === 0) return { label: 'No stock', tone: 'muted' };
  if (row.allocated > usable) return { label: 'Over-allocated', tone: 'full' };
  if (row.under_repair > 0 && usable <= 0) return { label: 'Under repair', tone: 'warn' };
  if (row.available === 0) return { label: 'Fully allocated', tone: 'full' };
  return { label: 'Available', tone: 'ok' };
}

/** "68% utilised · Good", plus how many are being repaired. */
export function utilisationText(row: ResourceRow): string {
  const parts = [`${row.utilisation_percent}% utilised`, row.utilisation_label];
  if (row.under_repair > 0) parts.push(`${row.under_repair} under repair`);
  return parts.join(' · ');
}

/** How full the bar is: capped at the bar's width, red once nothing is left. */
export function barTone(row: ResourceRow): 'good' | 'busy' | 'full' {
  if (row.utilisation_label === 'Full' || row.utilisation_label === 'Over-allocated') return 'full';
  if (row.utilisation_label === 'Busy') return 'busy';
  return 'good';
}

export const TYPE_ICON_NAME: Record<ResourceType, string> = {
  FURNITURE: 'armchair',
  AV_EQUIPMENT: 'projector',
  TEACHING_AIDS: 'presentation',
  IT_EQUIPMENT: 'laptop',
  KITCHEN_EQUIPMENT: 'kitchen',
  VEHICLE: 'bus',
  VENUE: 'venue',
  SHARED_SERVICE: 'service',
  OTHER: 'package',
};

const HEADERS = [
  'ID',
  'Resource',
  'Type',
  'Department',
  'Campus',
  'Total',
  'Under repair',
  'Allocated',
  'Pending',
  'Available',
  'Storage location',
  'Custodian',
  'Status',
];

/** The register as a CSV file, in the order it is on screen. */
export function buildRegisterCsv(rows: readonly ResourceRow[]): string {
  const lines = [HEADERS.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.code,
        row.name,
        row.type_label,
        row.department,
        row.campus,
        row.total,
        row.under_repair,
        row.allocated,
        row.pending,
        row.available,
        row.storage_location,
        row.custodian,
        resourceStatus(row).label,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

export const formatWhen = (iso: string): string =>
  new Date(iso).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
