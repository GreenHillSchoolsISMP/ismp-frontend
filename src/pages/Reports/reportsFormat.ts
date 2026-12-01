import type { OperationsReportDto } from '../../api/operationsReport';
import { csvCell } from '../TeamWorkload/workloadFormat';
import { scopeLabel } from '../Overview/overviewFormat';

/** Hours as people say them: minutes, hours (4.2 hrs), or days. */
export function formatResponse(hours: number | null): string {
  if (hours === null || Number.isNaN(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 48) return `${Math.round(hours * 10) / 10} hrs`;
  return `${Math.round((hours / 24) * 10) / 10} days`;
}

/** The share of the tallest bar, so the biggest month fills the chart. */
export function barShare(count: number, tallest: number): number {
  return tallest > 0 ? Math.max(count > 0 ? 3 : 0, Math.round((count / tallest) * 100)) : 0;
}

/** What the words on this page mean. The page prints them and the export carries them. */
export const DEFINITIONS: { term: string; meaning: string }[] = [
  { term: 'Submitted', meaning: 'a service request made in the month.' },
  { term: 'Fulfilled', meaning: 'completed (resolved or closed) and not declined.' },
  { term: 'Declined', meaning: 'turned down by an officer. It is left out of the fulfilment rate.' },
  {
    term: 'Fulfilment rate',
    meaning:
      'of the requests that were completed or have passed the date they were needed, the share completed by that date. A request with no date is on time once it is completed.',
  },
  { term: 'Response', meaning: 'from submission to the first action: accepted, approved or declined.' },
  { term: 'Utilisation', meaning: 'unit-hours held, reserved or on loan, out of unit-hours registered, over the month so far.' },
];

/** The report as a CSV file: a block for each part of the page, one after another. */
export function buildReportCsv(report: OperationsReportDto): string {
  const line = (...cells: (string | number | null)[]) => cells.map(csvCell).join(',');
  const { cards } = report;
  const rows: string[] = [
    line('Reports & analytics'),
    line('Month', report.period.label),
    line('Scope', scopeLabel(report.scope)),
    '',
    line('Summary'),
    line('Requests received', cards.received),
    line('Fulfilment rate (%)', cards.fulfilment.rate),
    line('Completed on time', cards.fulfilment.on_time),
    line('Completed or past needed-by date', cards.fulfilment.due),
    line('Average response (hours)', cards.response.average_hours === null ? null : Math.round(cards.response.average_hours * 10) / 10),
    line('Asset utilisation (%)', cards.utilisation.percent),
    '',
    line('Monthly request volume', report.volume.year),
    line('Month', 'Requests'),
    ...report.volume.months.map((month) => line(month.label, month.count)),
    '',
    line('Requests by campus', report.period.label),
    line('Campus', 'Requests', 'Share (%)'),
    ...report.campuses.map((row) => line(row.campus, row.count, row.percent)),
    '',
    line('Service category performance'),
    line('Category', 'Requests', 'Fulfilled', 'Rate (%)'),
    ...report.categories.map((row) => line(row.category, row.requests, row.fulfilled, row.rate)),
    '',
    line('Control indicators (now)'),
    line('Indicator', 'Count'),
    ...report.controls.map((row) => line(row.label, row.count)),
    '',
    line('Definitions'),
    ...DEFINITIONS.map((item) => line(item.term, item.meaning)),
  ];
  return rows.join('\r\n');
}

/** A file name such as reports-ict-2026-11.csv. */
export function reportFileName(report: OperationsReportDto, extension: string): string {
  const scope = (report.scope.department ?? 'all-departments')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `reports-${scope}-${report.period.month}.${extension}`;
}
