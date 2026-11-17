import { apiClient } from "./client";
/**
 * The escalation queue endpoints, scoped on the server by the signed-in
 * user's own profile, so no request carries a campus, department or incident
 * filter: a Department Supervisor sees their campus and department, a
 * Department Head sees their department on every campus, and an
 * Administrator sees everything.
 */export interface SlaEscalationDto {
  id: number;
  incident_ticket_number: string;
  incident_title: string;
  /** Machine code, e.g. `SLA_BREACH`. */
  event_type: string;
  /** Human label for `event_type`, ready to display. */
  reason: string;
  tier: number;
  episode: number;
  created_at: string;
  notifications_sent_at: string | null;
  sla_due_at: string | null;
  incident_status: string;
  acknowledged: boolean;
  acknowledged_at: string | null;
  acknowledged_by_id: number | null;
    /** The campus of the ticket. */
  incident_campus: string;
  /** What the person typed for a manual escalation; empty for automatic ones. */
  note: string;
  /** Who escalated it by hand; empty for automatic escalations. */
  escalated_by_name: string;
    /** The department the ticket belongs to. */
  incident_department: string;
  /** Who owns the ticket now; empty when nobody does. */
  incident_assignee_name: string;
}

/** The paginated envelope of the escalation queue. */
export interface SlaEscalationPageDto {
  count: number;
  next: string | null;
  previous: string | null;
  results: SlaEscalationDto[];
}

/** The answer of `POST /api/v1/technician/sla-escalations/<pk>/acknowledge/`. */
export interface SlaEscalationAckDto {
  id: number;
  incident_ticket_number: string;
  event_type: string;
  reason: string;
  tier: number;
  acknowledged: boolean;
  acknowledged_at: string | null;
  acknowledged_by_id: number | null;
}

const PAGE_SIZE = 100;

/** `GET /api/v1/technician/sla-escalations/` */
export async function fetchSlaEscalations(
  signal?: AbortSignal,
  page = 1
): Promise<SlaEscalationPageDto> {
  const { data } = await apiClient.get<SlaEscalationPageDto>(
    "/technician/sla-escalations/",
    { params: { page, page_size: PAGE_SIZE }, signal }
  );
  return data;
}

/** Fetch every page of the escalation queue. */
export async function fetchAllSlaEscalations(
  signal?: AbortSignal
): Promise<SlaEscalationPageDto> {
  const firstPage = await fetchSlaEscalations(signal);
  const results = [...firstPage.results];
  let currentPage = firstPage;
  let pageNumber = 1;

  while (currentPage.next) {
    if (currentPage.results.length === 0) break;
    pageNumber += 1;
    currentPage = await fetchSlaEscalations(signal, pageNumber);
    results.push(...currentPage.results);
  }

  return {
    ...firstPage,
    results,
    next: currentPage.next,
  };
}

/**
 * `POST /api/v1/technician/sla-escalations/<pk>/acknowledge/`
 *
 * Records that the supervisor has seen the escalation. A second attempt
 * answers 409.
 */
export async function acknowledgeSlaEscalation(
  id: number,
  signal?: AbortSignal
): Promise<SlaEscalationAckDto> {
  const { data } = await apiClient.post<SlaEscalationAckDto>(
    `/technician/sla-escalations/${id}/acknowledge/`,
    undefined,
    { signal }
  );
  return data;
}
