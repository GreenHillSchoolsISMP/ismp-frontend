import type { IssueRow, IssueStatus } from '../../api/issuance';
import { csvCell } from '../TeamWorkload/workloadFormat';

export const STATUS_LABELS: Record<IssueStatus, string> = {
  reserved: 'Reserved',
  in_use: 'In use',
  due_today: 'Due today',
  overdue: 'Overdue',
  returned: 'Returned',
};

export const STATUS_OPTIONS: { value: IssueStatus; label: string }[] = [
  { value: 'in_use', label: 'In use' },
  { value: 'due_today', label: 'Due today' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'returned', label: 'Returned' },
];

export const CONDITION_LABELS: Record<string, string> = {
  good: 'Good',
  damaged: 'Damaged',
  lost: 'Lost',
};

export const formatWhen = (iso: string | null): string =>
  iso
    ? new Date(iso).toLocaleString([], { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '—';

const HEADERS = [
  'Issue',
  'Item',
  'Code',
  'Quantity',
  'Issued to',
  'Department',
  'Campus',
  'Issued',
  'Due back',
  'Status',
  'Returned',
  'Condition',
  'Request',
];

/** The register on screen as a CSV file. */
export function buildIssuanceCsv(rows: readonly IssueRow[]): string {
  const lines = [HEADERS.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(
      [
        row.issue_code,
        row.resource,
        row.code,
        row.quantity,
        row.holder,
        row.holder_department,
        row.campus,
        row.issued_at ? new Date(row.issued_at).toLocaleString() : '',
        row.due_at ? new Date(row.due_at).toLocaleString() : '',
        STATUS_LABELS[row.status],
        row.returned_at ? new Date(row.returned_at).toLocaleString() : '',
        CONDITION_LABELS[row.condition] ?? '',
        row.ticket_number,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}
