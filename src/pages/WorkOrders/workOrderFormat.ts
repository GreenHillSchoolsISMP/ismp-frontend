import type { WorkOrder } from '../../api/workOrders';
import { csvCell } from '../TeamWorkload/workloadFormat';

export const formatDue = (iso: string | null): string =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })
    : 'No due date';

const HEADERS = [
  'Work order',
  'Title',
  'Status',
  'Priority',
  'Department',
  'Campus',
  'Location',
  'Assigned to',
  'Due',
  'Overdue',
  'Ticket',
  'Raised by',
  'Completed',
  'What was done',
];

/** The work orders on the board as a CSV file. */
export function buildWorkOrdersCsv(orders: readonly WorkOrder[]): string {
  const lines = [HEADERS.map(csvCell).join(',')];
  for (const order of orders) {
    lines.push(
      [
        order.code,
        order.title,
        order.status_label,
        order.priority_label,
        order.department,
        order.campus,
        order.location,
        order.assignee,
        order.due_date ?? '',
        order.overdue ? 'Yes' : '',
        order.ticket_number,
        order.created_by,
        order.completed_at ? new Date(order.completed_at).toLocaleString() : '',
        order.completion_note,
      ]
        .map(csvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}
