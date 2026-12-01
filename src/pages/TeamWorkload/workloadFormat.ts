import type {
  KindCounts,
  KindKey,
  WorkloadOfficer,
  WorkloadPeriod,
} from '../../api/teamWorkload';

/** Which tickets the numbers count: both kinds, or one kind alone. */
export type KindView = 'all' | KindKey;

export type SortKey = 'name' | 'open' | 'awaiting' | 'overdue' | 'completed' | 'time';
export type SortDirection = 'asc' | 'desc';

export const PERIOD_LABELS: Record<WorkloadPeriod, string> = {
  '7': 'Last 7 days',
  '30': 'Last 30 days',
  '90': 'Last 90 days',
  all: 'All time',
};

/** The number for what is being looked at: the total, or one kind's share. */
export function pick(counts: KindCounts, view: KindView): number {
  return view === 'all' ? counts.total : counts[view];
}

/** "3 incidents · 2 requests", kept apart as the page promises. */
export function breakdown(counts: KindCounts): string {
  const incidents = `${counts.incidents} ${counts.incidents === 1 ? 'incident' : 'incidents'}`;
  const requests = `${counts.service_requests} ${
    counts.service_requests === 1 ? 'request' : 'requests'
  }`;
  return `${incidents} · ${requests}`;
}

/** Hours as people say them: minutes, hours, or days. */
export function formatHours(hours: number | null): string {
  if (hours === null || Number.isNaN(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} h`;
  return `${Math.round((hours / 24) * 10) / 10} days`;
}

function averageFor(officer: WorkloadOfficer, view: KindView): number | null {
  const average = officer.avg_resolution_hours;
  return view === 'all' ? average.overall : average[view];
}

const value: Record<Exclude<SortKey, 'name' | 'time'>, (o: WorkloadOfficer, v: KindView) => number> = {
  open: (o, v) => pick(o.open, v),
  awaiting: (o, v) => pick(o.awaiting_acceptance, v),
  overdue: (o, v) => pick(o.overdue, v),
  completed: (o, v) => pick(o.completed, v),
};

/** A sorted copy. Ties fall back to the name, and unknown times always go last. */
export function sortOfficers(
  officers: readonly WorkloadOfficer[],
  key: SortKey,
  direction: SortDirection,
  view: KindView
): WorkloadOfficer[] {
  const sign = direction === 'asc' ? 1 : -1;
  const byName = (a: WorkloadOfficer, b: WorkloadOfficer) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

  return [...officers].sort((a, b) => {
    if (key === 'name') return sign * byName(a, b);
    if (key === 'time') {
      const x = averageFor(a, view);
      const y = averageFor(b, view);
      if (x === null && y === null) return byName(a, b);
      if (x === null) return 1;
      if (y === null) return -1;
      return sign * (x - y) || byName(a, b);
    }
    return sign * (value[key](a, view) - value[key](b, view)) || byName(a, b);
  });
}

/**
 * One cell of a CSV file. A cell a spreadsheet would read as a formula (it
 * starts with = + - or @) is made plain text, so a name or title cannot run
 * anything when the file is opened.
 */
export function csvCell(raw: string | number | boolean | null): string {
  if (raw === null) return '';
  let text = String(raw);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const CSV_HEADERS = [
  'Officer',
  'Email',
  'Campus',
  'Department',
  'Available',
  'Open incidents',
  'Open service requests',
  'Open total',
  'Waiting incidents',
  'Waiting service requests',
  'Overdue incidents',
  'Overdue service requests',
  'Completed incidents',
  'Completed service requests',
  'Completed total',
  'Average hours to resolve',
];

/** The page as a CSV file: every officer shown, with both kinds apart. */
export function buildCsv(officers: readonly WorkloadOfficer[], periodLabel: string): string {
  const lines = [`Team workload,${csvCell(periodLabel)}`, CSV_HEADERS.map(csvCell).join(',')];
  for (const o of officers) {
    lines.push(
      [
        o.name,
        o.email,
        o.campus,
        o.department,
        o.is_available ? 'Yes' : 'No',
        o.open.incidents,
        o.open.service_requests,
        o.open.total,
        o.awaiting_acceptance.incidents,
        o.awaiting_acceptance.service_requests,
        o.overdue.incidents,
        o.overdue.service_requests,
        o.completed.incidents,
        o.completed.service_requests,
        o.completed.total,
        o.avg_resolution_hours.overall,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

/** Gives the browser a text file to save. */
export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

/** A date as people read it: 5 Dec 2026, or a dash when there is none. */
export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/** Which colour a workload bar takes: green, amber, or full. */
export function loadLevel(open: number, cap: number | null): 'ok' | 'warn' | 'full' | 'plain' {
  if (cap === null) return 'plain';
  if (open >= cap) return 'full';
  return open / cap >= 0.7 ? 'warn' : 'ok';
}
