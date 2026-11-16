import type { OfficerQueueItemDto } from '../../api/officer';
import { formatRelative } from '../../utils/format';

/** A service request as the supervisor dashboard lists it. It has no priority. */
export interface SupervisorRequest {
  id: string;
  title: string;
  /** The service asked for, e.g. "Bus booking". */
  service: string;
  department: string;
  campus: string;
  /** The display state: Open, In Progress, Resolved or Closed. */
  status: string;
  reportedBy: string;
  requestedOn: string;
  createdAt: string;
  /** Empty when nobody holds it yet. */
  assigneeName: string;
}

export function toSupervisorRequest(item: OfficerQueueItemDto): SupervisorRequest {
  return {
    id: item.ticket_number,
    title: item.title,
    service: item.subcategory,
    department: item.department,
    campus: item.campus,
    status: item.state_label,
    reportedBy: item.reported_by,
    requestedOn: formatRelative(item.created_at),
    createdAt: item.created_at,
    assigneeName: item.assigned_to_name || '',
  };
}