import type { OfficerQueueItemDto } from '../../api/officer';
import type {
  Incident,
  Priority,
  RecentTicket,
  SlaStatus,
  Technician,
} from '../../types';
import { formatRelative } from '../../utils/format';
import { officerStatus, ticketIsClosed } from '../CampusActionOfficer/officerStatus';

/** A running ticket that has used this much of its SLA time is at risk. */
const AT_RISK_PERCENT = 75;

const PRIORITY_BY_CODE: Record<string, Priority> = {
  P1: 'Critical',
  P2: 'High',
  P3: 'Medium',
  P4: 'Low',
};

const priorityOf = (item: OfficerQueueItemDto): Priority =>
  (item.priority && PRIORITY_BY_CODE[item.priority]) || 'Low';

/**
 * The SLA badge. Only a running clock can be breached or at risk; a paused,
 * stopped or missing clock shows as on track.
 */
export function slaStatusOf(item: OfficerQueueItemDto): SlaStatus {
  if (item.sla_clock !== 'running') return 'On Track';

  const remaining = item.sla_remaining_minutes;
  if (remaining !== null && remaining !== undefined && remaining < 0) {
    return 'Breached';
  }

  const percent = item.sla_percent_elapsed;
  if (percent !== null && percent !== undefined && percent >= AT_RISK_PERCENT) {
    return 'At Risk';
  }
  return 'On Track';
}

const assigneeIdOf = (item: OfficerQueueItemDto): string | undefined =>
  item.assigned_to_id === null || item.assigned_to_id === undefined
    ? undefined
    : String(item.assigned_to_id);

export function toSupervisorIncident(item: OfficerQueueItemDto): Incident {
  return {
    id: item.ticket_number,
    title: item.title,
    department: item.department,
    campus: item.campus,
    priority: priorityOf(item),
    sla: slaStatusOf(item),
    opened: formatRelative(item.created_at),
    resolutionTarget: item.sla ? `Within ${item.sla}` : undefined,
    assigneeId: assigneeIdOf(item),
    assigneeName: item.assigned_to_name || undefined,
    campusId: item.campus_id ?? undefined,
    escalated: (item.current_escalation_tier ?? 0) > 0,
  };
}

export function toSupervisorTicket(item: OfficerQueueItemDto): RecentTicket {
  return {
    id: item.ticket_number,
    title: item.title,
    // The queue does not carry the description; the detail page loads it.
    description: '',
    department: item.department,
    campus: item.campus,
    priority: priorityOf(item),
    status: officerStatus(item.status, item.state),
    closed: ticketIsClosed(item),
    reportedBy: item.reported_by,
    reportedOn: formatRelative(item.created_at),
    createdAt: item.created_at,
    assigneeId: assigneeIdOf(item),
    escalated: (item.current_escalation_tier ?? 0) > 0,
  };
}

/** The people who actually hold tickets in this list, from the server. */
export function techniciansFrom(items: OfficerQueueItemDto[]): Technician[] {
  const seen = new Map<string, string>();
  for (const item of items) {
    const id = assigneeIdOf(item);
    if (id) seen.set(id, item.assigned_to_name || `User ${id}`);
  }
  return Array.from(seen, ([id, name]) => ({ id, name }));
}