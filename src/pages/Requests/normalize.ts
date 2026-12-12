import type {
  ApprovalState,
  Ticket,
  TicketApproval,
  TicketKind,
  TicketPriority,
  TicketStatus,
  TicketUpdate,
} from './requestTypes';

/**
 * Adapters that map the Django API payloads onto the dashboard's `Ticket`
 * model. Keeping the mapping in one place means the UI never depends on the
 * backend's field names (which mix snake_case and camelCase).
 */

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface RawIncident {
  id: number;
  ticket_number: string;
  title: string;
  description?: string;
  category_name?: string | null;
  subcategory_name?: string | null;
  campus_name?: string | null;
  school_name?: string | null;
  location?: string | null;
  status: string;
  priority?: string | null;
  sla?: string | null;
  required_by?: string | null;
  created_at: string;
  reporter_name?: string;
  reporter_email?: string;
  reporter_phone?: string;
  assigned_to_id?: number | null;
  assigned_to_name?: string | null;
  is_assigned?: boolean | null;
  attachment_count?: number;
  updated_at?: string;
  resolution?: string | null;
  timeline?: RawTimelineEntry[];
}

export interface RawServiceRequest {
  id: number;
  ticketNumber: string;
  title?: string | number | null;
  description?: string | null;
  status: string;
  service_name?: string | null;
  category?: number | string | null;
  category_name?: string | null;
  campus_name?: string | null;
  school_name?: string | null;
  department_name?: string | null;
  service_location?: string | null;
  urgency?: string | null;
  required_by?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  reportedBy?: string | null;
  attachment_count?: number;
  resolution?: string | null;
  business_justification?: string | null;
  service_details?: Record<string, unknown> | null;
  declined_at?: string | null;
  decline_reason?: string | null;
  timeline?: RawTimelineEntry[];
}

export interface RawTimelineEntry {
  at?: string;
  created_at?: string;
  label?: string;
  action?: string;
  note?: string;
}

const STATUS_MAP: Record<string, TicketStatus> = {
  OPEN: 'submitted',
  SUBMITTED: 'submitted',
  REOPENED: 'reopened',
  NEW: 'submitted',
  PENDING: 'pending-approval',
  PENDING_APPROVAL: 'pending-approval',
  'PENDING APPROVAL': 'pending-approval',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  IN_PROGRESS: 'in-progress',
  'IN PROGRESS': 'in-progress',
  RESOLVED: 'completed',
  COMPLETED: 'completed',
  CLOSED: 'closed',
};

export function mapStatus(raw: string | null | undefined): TicketStatus {
  if (!raw) return 'submitted';
  const key = raw.trim().toUpperCase().replace(/-/g, '_');
  return STATUS_MAP[key] ?? 'submitted';
}

const URGENCY_MAP: Record<string, TicketPriority> = {
  CRITICAL: 'P1',
  HIGH: 'P2',
  MEDIUM: 'P3',
  LOW: 'P4',
};

export function mapPriority(
  raw: string | null | undefined
): TicketPriority {
  if (!raw) return 'P3';
  const key = raw.trim().toUpperCase();
  if (key === 'P1' || key === 'P2' || key === 'P3' || key === 'P4') return key;
  return URGENCY_MAP[key] ?? 'P3';
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'IS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function mapTimeline(
  entries: RawTimelineEntry[] | undefined,
  fallback: TicketUpdate[]
): TicketUpdate[] {
  if (!entries || entries.length === 0) return fallback;

  return entries.map((entry) => ({
    at: entry.at ?? entry.created_at ?? new Date().toISOString(),
    label: entry.label ?? entry.action ?? 'Update',
    note: entry.note,
  }));
}

function approvalFrom(
  state: ApprovalState | undefined,
  comment?: string,
  decidedAt?: string
): TicketApproval | undefined {
  if (!state) return undefined;
  return { state, comment, decidedAt };
}

export function normalizeIncident(raw: RawIncident): Ticket {
  const status = mapStatus(raw.status);
  const reporter = raw.reporter_name?.trim() || 'You';
  const officer = raw.assigned_to_name?.trim();
  const createdAt = raw.created_at;
  const updatedAt = raw.updated_at ?? createdAt;

  return {
    id: raw.ticket_number,
    kind: 'incident',
    title: raw.title,
    category:
      raw.category_name ?? raw.subcategory_name ?? 'Uncategorised incident',
    location: placeWithSchool(
      raw.location ?? raw.campus_name ?? 'Not specified',
      raw.campus_name,
      raw.school_name
    ),
    status,
    priority: mapPriority(raw.priority ?? raw.sla),
    requestedAt: createdAt,
    lastUpdatedAt: updatedAt,
    requiredBy: raw.required_by ?? undefined,
    assignee: officer
      ? { name: officer, initials: initialsOf(officer) }
      : undefined,
    isAssigned:
      typeof raw.is_assigned === 'boolean'
        ? raw.is_assigned
        : raw.assigned_to_id != null || Boolean(officer)
          ? true
          : undefined,
    requester: {
      name: reporter,
      email: raw.reporter_email ?? '',
      department: raw.campus_name ?? 'GreenHill',
    },
    description:
      raw.description ?? 'No description was provided with this report.',
    resolution: raw.resolution ?? undefined,
    // The history payload lists a count only, so no file rows are invented.
    attachments: [],
    attachmentCount: raw.attachment_count ?? 0,
    timeline: mapTimeline(raw.timeline, [
      {
        at: createdAt,
        label: 'Incident reported',
        note: 'This report was submitted through the ISMP portal.',
      },
      ...(updatedAt !== createdAt
        ? [
            {
              at: updatedAt,
              label: 'Status updated',
              note: `The report is now ${status.replace('-', ' ')}.`,
            },
          ]
        : []),
    ]),
  };
}

export function normalizeServiceRequest(raw: RawServiceRequest): Ticket {
  const status = mapStatus(raw.status);
  const createdAt = raw.createdAt;
  const updatedAt = raw.updatedAt ?? createdAt;
  const submittedTitle =
    typeof raw.title === 'string' ? raw.title.trim() : '';
  const title =
    (submittedTitle && !/^\d+$/.test(submittedTitle)
      ? submittedTitle
      : undefined) ||
    raw.service_name?.trim() ||
    'Service request';
  const reporter = raw.reportedBy?.trim() || 'You';

  const approvalState: ApprovalState | undefined =
    status === 'rejected'
      ? 'rejected'
      : status === 'approved' ||
        status === 'in-progress' ||
        status === 'completed' ||
        status === 'closed'
        ? 'approved'
        : status === 'pending-approval'
          ? 'pending'
          : undefined;

  const categoryName = raw.category_name?.trim();
  const categoryValue =
    typeof raw.category === 'string' ? raw.category.trim() : raw.category;

  return {
    id: raw.ticketNumber,
    kind: 'service',
    title,
    category:
      (categoryName && !/^\d+$/.test(categoryName) ? categoryName : undefined) ||
      (typeof categoryValue === 'string' && !/^\d+$/.test(categoryValue)
        ? categoryValue
        : undefined) ||
      raw.service_name?.trim() ||
      'Service request',
    service: raw.service_name ?? undefined,
    serviceLocation: raw.service_location ?? undefined,
    serviceDetails: raw.service_details ?? undefined,
    location: placeWithSchool(
      raw.service_location ?? raw.campus_name ?? 'Not specified',
      raw.campus_name,
      raw.school_name
    ),
    status,
    priority: mapPriority(raw.urgency),
    requestedAt: createdAt,
    lastUpdatedAt: updatedAt,
    requiredBy: raw.required_by ?? undefined,
    requester: {
      name: reporter,
      email: '',
      department: raw.department_name ?? raw.campus_name ?? 'GreenHill',
    },
    description:
      raw.description ??
      raw.business_justification ??
      'No description was provided with this request.',
    approval: approvalFrom(approvalState),
    resolution: raw.resolution ?? undefined,
    declineReason: raw.declined_at ? raw.decline_reason?.trim() || undefined : undefined,
    // The history payload lists a count only, so no file rows are invented.
    attachments: [],
    attachmentCount: raw.attachment_count ?? 0,
    timeline: mapTimeline(raw.timeline, [
      {
        at: createdAt,
        label: 'Request submitted',
        note: 'This request was submitted through the ISMP portal.',
      },
      ...(updatedAt !== createdAt
        ? [
            {
              at: updatedAt,
              label: 'Status updated',
              note: `The request is now ${status.replace('-', ' ')}.`,
            },
          ]
        : []),
    ]),
  };
}

export function normalizeTicket(raw: unknown, kind: TicketKind): Ticket {
  if (kind === 'incident') {
    return normalizeIncident(raw as RawIncident);
  }
  return normalizeServiceRequest(raw as RawServiceRequest);
}

export { initialsOf };

/**
 * The place a request was made, with its school when it has one. The campus
 * always comes with the school, because two campuses share school names.
 */
export function placeWithSchool(
  place: string,
  campus?: string | null,
  school?: string | null
): string {
  const schoolName = school?.trim();
  if (!schoolName) return place;
  const campusName = campus?.trim();
  const parts: string[] = [];
  if (place !== 'Not specified') parts.push(place);
  if (campusName && campusName !== place) parts.push(campusName);
  parts.push(schoolName);
  return parts.join(' · ');
}
