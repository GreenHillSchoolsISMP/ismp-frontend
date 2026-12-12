import { apiClient } from "./client";
import type { SlaEscalationDto } from "./escalations";

/**
 * The Action Officer endpoints: the department queue, claiming and
 * accepting tickets, status updates and internal work notes.
 *
 * Everything here is scoped by the signed-in user's own profile (campus,
 * department and role), so no request carries a campus or department filter.
 */

/** How the backend groups a raw ticket status for display. */
export type OfficerQueueState = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

/** Incident priority codes. Service requests carry no priority. */
export type OfficerPriorityCode = "P1" | "P2" | "P3" | "P4";

export type TicketKind = "incident" | "service";

/**
 * The campus and department the queue was filtered by. A `null` means the
 * role is not limited by that field (a Department Head sees every campus, an
 * Administrator sees everything).
 */
export interface OfficerQueueScope {
  role: string;
  campus: string | null;
  department: string | null;
}

export interface OfficerSuggestionDto {
  id: number;
  name: string;
}

export interface OfficerEscalationDto {
  id: number;
  event_type: string;
  reason: string;
  tier: number;
  episode: number;
  created_at: string;
}

/** Where a service request is in its delivery. */
export type RequestStage = "pending" | "approved" | "provided" | "completed" | "declined";

/** What an officer can do to move a service request along. */
export type RequestLifecycleAction =
  | "approve"
  | "decline"
  | "provide"
  | "complete"
  | "forward_procurement";

/** Units a service request has set aside, or has out on loan. */
export interface OfficerAllocationDto {
  id: number;
  resource_id: number;
  resource: string;
  code: string;
  quantity: number;
  status: "RESERVED" | "ISSUED" | "RETURNED" | "RELEASED";
  starts_at: string;
  ends_at: string | null;
  condition: string;
  over_capacity: boolean;
  /** The resource is a room or vehicle booked by time, not an item lent out. */
  bookable?: boolean;
}

/** What a borrowed item can be reserved from, and how much is free for its dates. */
export interface ResourceOptionsDto {
  borrowed: boolean;
  /** A venue booking: the request gave a start and an end and a venue looks like it. */
  booking?: boolean;
  /** True when there is stock on the register to choose from. */
  needs_resource: boolean;
  quantity: number | null;
  starts_at: string | null;
  ends_at: string | null;
  suggested_id: number | null;
  /** May this person approve more than is free? */
  can_override: boolean;
  resources: {
    id: number;
    code: string;
    name: string;
    total: number;
    under_repair: number;
    free: number;
    /** A venue or a team, booked for a time. */
    is_bookable?: boolean;
    /** Who holds the time, for a venue that is taken. */
    clashes?: { ticket_number: string; title: string; starts_at: string; ends_at: string | null }[];
    /** Other requests still waiting for this item at these times. */
    waiting?: { ticket_number: string; title: string; starts_at: string | null; ends_at: string | null }[];
  }[];
}

/** What an officer has to look at before saying yes to a service request. */
export type FulfilmentKind = "task" | "stock" | "booking";

/** A piece of work already booked on the officer's calendar. */
export interface ScheduleSlotDto {
  ticket_number: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
}

/**
 * `GET /api/v1/technician/tickets/<n>/review/`: everything the Review, Confirm
 * and Approve screens show.
 */
export interface RequestReviewDto {
  kind: FulfilmentKind;
  asked: {
    quantity: number | null;
    starts_at: string | null;
    ends_at: string | null;
    needed_by: string | null;
  };
  /** The stock or venues to choose from. Null for a task. */
  options: ResourceOptionsDto | null;
  /** Who the requester will be told to contact. */
  provider: { name: string; email: string; phone: string; role: string; department: string };
  /** The officer's workload and the work already booked for them. */
  schedule: {
    open: number;
    waiting_review: number;
    slots: ScheduleSlotDto[];
    clashes: ScheduleSlotDto[];
  };
  procurement_url: string;
}

/** The condition a loan came back in. */
export type ReturnCondition = "good" | "damaged" | "lost";

/** One answer the requester gave on a service's own form. */
export interface OfficerQueueDetailDto {
  key: string;
  label: string;
  type: string;
  value: string;
}

/** One ticket in `GET /technician/queue/`. */
export interface OfficerQueueItemDto {
  ticket_number: string;
  kind: TicketKind;
  title: string;
  /** Raw backend status, e.g. `OPEN` or `PENDING_PARTS`. */
  status: string;
  state: OfficerQueueState;
  state_label: string;
  /** True once the ticket is closed, by the requester or automatically. */
  closed?: boolean;
  /** Resolved and waiting for the requester's confirmation. */
  awaiting_confirmation?: boolean;
  priority: OfficerPriorityCode | null;
  sla: string | null;
  required_by: string | null;
  category: string;
  subcategory: string;
  location: string;
  campus_id: number | null;
  campus: string;
  /** The school the report was made for; empty when none. */
  school_id?: number | null;
  school?: string;
  department_id: number | null;
  department: string;
  reported_by: string;
  assigned_to_id: number | null;
  assigned_to_name: string;
  accepted_at: string | null;
  auto_assigned: boolean;
  routing_reason: string;
  picked_up: boolean;
  suggested_for_me: boolean;
  suggested_for: OfficerSuggestionDto[];
  closure_deadline_at?: string | null;
  closed_at?: string | null;
  was_reopened: boolean;
  created_at: string;
  age_days: number;
  current_escalation_tier: number | null;
  escalation_history?: OfficerEscalationDto[];
  sla_due_at?: string | null;
  sla_target_minutes?: number | null;
  sla_remaining_minutes?: number | null;
  sla_percent_elapsed?: number | null;
  sla_clock?: "running" | "paused" | "stopped" | null;
  sla_paused?: boolean;
  /**
   * What the requester answered on the service's own form, in the form's
   * order. Empty for an incident.
   */
  details?: OfficerQueueDetailDto[];
  /** A service request's delivery stage. Null for an incident. */
  lifecycle?: RequestStage | null;
  approved_at?: string | null;
  provided_at?: string | null;
  declined_at?: string | null;
  decline_reason?: string;
  /** What the request has set aside from the register, if anything. */
  allocation?: OfficerAllocationDto | null;
}

export interface OfficerQueueDto {
  count: number;
  page?: number;
  page_size?: number;
  total_pages?: number;
  scope: OfficerQueueScope;
  results: OfficerQueueItemDto[];
}

/** The answer of assign-to-me and accept. */
export interface OfficerAssignmentDto {
  ticket_number: string;
  kind: TicketKind;
  status: string;
  assigned_to_id: number | null;
  assigned_to_name: string;
  accepted_at: string | null;
  last_updated: string | null;
}

export type OfficerStatusChoice = "IN_PROGRESS" | "PENDING_PARTS" | "RESOLVED";

export interface OfficerStatusPayload {
  status: OfficerStatusChoice;
  /** Required when resolving; ignored otherwise. */
  resolutionSummary?: string;
  /** Required when putting the ticket on hold; refused otherwise. */
  holdReason?: string;
}

/** The answer of `PATCH /technician/tickets/<n>/status/`. */
export interface OfficerStatusResultDto {
  ticket_number: string;
  kind: TicketKind;
  status: string;
  status_label: string;
  resolution_summary: string;
  resolved_at: string | null;
  closure_deadline_at: string | null;
  last_updated: string | null;
}

/** An internal note. Requesters never receive these. */
export interface WorkNoteDto {
  id: number;
  body: string;
  author_id: number | null;
  author_name: string;
  created_at: string;
}

export interface OfficerQueueQuery {
  assigned?: "me" | "unassigned";
  suggested?: "me";
  /** Comma separated raw statuses, e.g. `OPEN,IN_PROGRESS`. */
  status?: string;
  /** Comma separated display states, e.g. `OPEN,RESOLVED`. */
  state?: string;
  /** Comma separated priority codes. Incidents only. */
  priority?: string;
  olderThanDays?: number;
  /** `created_at` (default), `priority`, `status` or `required_by`, `-` for desc. */
  ordering?: string;
  /** Page number from 1. Asking for a page turns paging on. */
  page?: number;
  pageSize?: number;
  /** Limit the list to one kind of ticket. */
  kind?: "incident" | "service";
}

/**
 * One ticket by its number, inside the signed-in person's own scope, or `null`
 * when it is not there. Uses `GET /api/v1/technician/tickets/search/`, so a
 * ticket page can open from a link even when its list was never loaded.
 */
export async function fetchTicketByNumber(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<OfficerQueueItemDto | null> {
  const number = ticketNumber.trim();
  if (!number) return null;
  const { data } = await apiClient.get<OfficerQueueDto>(
    "/technician/tickets/search/",
    {
      params: {
        q: number,
        kind: number.toUpperCase().startsWith("INC-") ? "incident" : undefined,
        page_size: 10,
      },
      signal,
    }
  );
  return (
    data.results.find(
      (row) => row.ticket_number.toLowerCase() === number.toLowerCase()
    ) ?? null
  );
}

const ticketPath = (ticketNumber: string) =>
  `/technician/tickets/${encodeURIComponent(ticketNumber)}`;

/** `GET /api/v1/technician/queue/` */
export async function fetchOfficerQueue(
  query: OfficerQueueQuery = {},
  signal?: AbortSignal
): Promise<OfficerQueueDto> {
  const params: Record<string, string | number> = {};
  if (query.assigned) params.assigned = query.assigned;
  if (query.suggested) params.suggested = query.suggested;
  if (query.status) params.status = query.status;
  if (query.state) params.state = query.state;
  if (query.priority) params.priority = query.priority;
  if (query.olderThanDays !== undefined) {
    params.older_than_days = query.olderThanDays;
  }
  if (query.ordering) params.ordering = query.ordering;
  if (query.kind) params.kind = query.kind;
  if (query.page !== undefined) params.page = query.page;
  if (query.pageSize !== undefined) params.page_size = query.pageSize;

  const { data } = await apiClient.get<OfficerQueueDto>("/technician/queue/", {
    params: Object.keys(params).length > 0 ? params : undefined,
    signal,
  });
  return data;
}

/**
 * `POST /api/v1/technician/tickets/<n>/assign-to-me/`
 *
 * Claims an unassigned (or only auto-assigned) ticket and starts work on it.
 * A ticket held by someone else answers 409.
 */
export async function claimTicket(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<OfficerAssignmentDto> {
  const { data } = await apiClient.post<OfficerAssignmentDto>(
    `${ticketPath(ticketNumber)}/assign-to-me/`,
    undefined,
    { signal }
  );
  return data;
}

/**
 * `POST /api/v1/technician/tickets/<n>/accept/`
 *
 * Confirms a ticket that is already assigned to the signed-in user.
 */
export async function acceptTicket(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<OfficerAssignmentDto> {
  const { data } = await apiClient.post<OfficerAssignmentDto>(
    `${ticketPath(ticketNumber)}/accept/`,
    undefined,
    { signal }
  );
  return data;
}

/** Who an escalation goes to: Tier 2 (supervisors) or Tier 3 (heads and administrators). */
export type EscalationTier = 2 | 3;

/**
 * `POST /api/v1/technician/tickets/<n>/escalate/`
 *
 * Escalates an incident by hand. The reason is required. An officer escalates
 * to Tier 2 and a supervisor to Tier 3; only an administrator chooses the
 * tier. Answers 409 when the ticket is resolved, closed or already escalated
 * to that tier.
 */
export async function escalateTicket(
  ticketNumber: string,
  reason: string,
  tier?: EscalationTier,
  signal?: AbortSignal
): Promise<SlaEscalationDto> {
  const { data } = await apiClient.post<SlaEscalationDto>(
    `${ticketPath(ticketNumber)}/escalate/`,
    tier === undefined ? { reason } : { reason, tier },
    { signal }
  );
  return data;
}

/**
 * `PATCH /api/v1/technician/tickets/<n>/status/`
 *
 * The backend requires a resolution summary to resolve and a hold reason to
 * put a ticket on hold; validation errors come back keyed by
 * `resolution_summary` or `hold_reason`.
 */
export async function updateOfficerTicketStatus(
  ticketNumber: string,
  payload: OfficerStatusPayload,
  signal?: AbortSignal
): Promise<OfficerStatusResultDto> {
  const body: Record<string, string> = { status: payload.status };
  if (payload.resolutionSummary !== undefined) {
    body.resolution_summary = payload.resolutionSummary;
  }
  if (payload.holdReason !== undefined) {
    body.hold_reason = payload.holdReason;
  }

  const { data } = await apiClient.patch<OfficerStatusResultDto>(
    `${ticketPath(ticketNumber)}/status/`,
    body,
    { signal }
  );
  return data;
}

/** `GET /api/v1/technician/tickets/<n>/notes/` */
export async function fetchWorkNotes(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<WorkNoteDto[]> {
  const { data } = await apiClient.get<WorkNoteDto[]>(
    `${ticketPath(ticketNumber)}/notes/`,
    { signal }
  );
  return data;
}

/** `POST /api/v1/technician/tickets/<n>/notes/` */
export async function createWorkNote(
  ticketNumber: string,
  body: string,
  signal?: AbortSignal
): Promise<WorkNoteDto> {
  const response = await apiClient.post<WorkNoteDto>(
    `${ticketPath(ticketNumber)}/notes/`,
    { body },
    { signal }
  );
  return response.data;
}

export interface OfficerQueueSummaryDto {
  total: number;
  suggested_for_me: number;
  sla_breached: number;
  sla_at_risk: number;
  resolved_today: number;
  states: { state: OfficerQueueState; label: string; count: number }[];
}

/** `GET /api/v1/technician/queue/summary/` */
export async function fetchQueueSummary(
  signal?: AbortSignal
): Promise<OfficerQueueSummaryDto> {
  const { data } = await apiClient.get<OfficerQueueSummaryDto>(
    "/technician/queue/summary/",
    { signal }
  );
  return data;
}

/**
 * `POST /api/v1/technician/tickets/<n>/lifecycle/`
 *
 * Approves, declines, provides or completes a service request. A decline needs
 * `reason` and a completion needs `summary`. Answers with the request as the
 * queue lists it, so the row can be replaced.
 */
export async function applyRequestLifecycle(
  ticketNumber: string,
  payload: {
    action: RequestLifecycleAction;
    reason?: string;
    summary?: string;
    /** Approving a borrowed item: where it comes from, and how many. */
    resource?: number;
    quantity?: number;
    /** Approving without setting anything aside in the register. */
    untracked?: boolean;
    /** Approving more than is free: why. */
    override_reason?: string;
    /** Completing a loan: the condition it came back in. */
    condition?: ReturnCondition;
    /** Approving a booking: other times than the ones asked for. */
    starts_at?: string;
    ends_at?: string;
    /** Approving a task: when the officer will do it. */
    scheduled_start?: string;
    scheduled_end?: string;
    /** A note the requester reads in the approval email. */
    message?: string;
  },
  signal?: AbortSignal
): Promise<OfficerQueueItemDto> {
  const { data } = await apiClient.post<OfficerQueueItemDto>(
    `${ticketPath(ticketNumber)}/lifecycle/`,
    payload,
    { signal }
  );
  return data;
}

/**
 * `GET /api/v1/technician/tickets/<n>/resource-options/`
 *
 * The stock a borrowed item can come from, with how many are free for the
 * dates asked for. Used by the approval dialog.
 */
export async function fetchResourceOptions(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<ResourceOptionsDto> {
  const { data } = await apiClient.get<ResourceOptionsDto>(
    `${ticketPath(ticketNumber)}/resource-options/`,
    { signal }
  );
  return data;
}

/**
 * `GET /api/v1/technician/tickets/<n>/review/`
 *
 * What the officer compares before approving: what was asked against what is
 * available (stock), the calendar of the item or venue (booking), or the
 * officer's own calendar and workload (task).
 */
export async function fetchRequestReview(
  ticketNumber: string,
  signal?: AbortSignal
): Promise<RequestReviewDto> {
  const { data } = await apiClient.get<RequestReviewDto>(
    `${ticketPath(ticketNumber)}/review/`,
    { signal }
  );
  return data;
}
