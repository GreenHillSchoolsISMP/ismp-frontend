import { apiClient } from "./client";

/**
 * Team workload: every Campus Action Officer and what is on their desk.
 * Mirrors `ismp-backend/ismp/team_workload.py`. Incidents and service requests
 * are always counted separately.
 */

/** A number kept apart for incidents and service requests, with their sum. */
export interface KindCounts {
  incidents: number;
  service_requests: number;
  total: number;
}

export type KindKey = "incidents" | "service_requests";

export interface WorkloadOfficer {
  id: number;
  name: string;
  email: string;
  campus_id: number | null;
  campus: string;
  department_id: number | null;
  department: string;
  is_available: boolean;
  /** The most tickets automatic assignment gives this officer; null for no limit. */
  ticket_cap: number | null;
  at_cap: boolean;
  last_login_at: string | null;
  open: KindCounts;
  awaiting_acceptance: KindCounts;
  overdue: KindCounts;
  /** Completed in the chosen period. */
  completed: KindCounts;
  avg_resolution_hours: {
    incidents: number | null;
    service_requests: number | null;
    overall: number | null;
  };
}

export interface WorkloadSummary {
  officers: number;
  available: number;
  at_cap: number;
  open: KindCounts;
  awaiting_acceptance: KindCounts;
  overdue: KindCounts;
  completed: KindCounts;
  /** Open tickets nobody has picked up yet. */
  unassigned: KindCounts;
}

export interface TeamWorkloadDto {
  period: WorkloadPeriod;
  generated_at: string;
  scope: {
    role: string;
    /** Set for a department head, whose view is limited to one department. */
    department_id: number | null;
    department: string | null;
  };
  summary: WorkloadSummary;
  officers: WorkloadOfficer[];
}

export type WorkloadPeriod = "7" | "30" | "90" | "all";

export interface WorkloadFilters {
  period: WorkloadPeriod;
  campus: string;
  department: string;
  available: "" | "true" | "false";
  search: string;
}

/** Leaves out every filter that is empty, so the address stays short. */
function cleanParams(params: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(params).filter(([, value]) => value.trim() !== "")
  );
}

/** `GET /api/v1/team-workload/` */
export async function fetchTeamWorkload(
  filters: WorkloadFilters,
  signal?: AbortSignal
): Promise<TeamWorkloadDto> {
  const { data } = await apiClient.get<TeamWorkloadDto>("/team-workload/", {
    params: cleanParams({ ...filters }),
    signal,
  });
  return data;
}

export interface WorkloadTicket {
  ticket_number: string;
  kind: "incident" | "service";
  title: string;
  status: string;
  state_label: string;
  /** Incidents only. */
  priority: string | null;
  campus: string;
  department: string;
  created_at: string;
  due_at: string | null;
  accepted: boolean;
  overdue: boolean;
  resolved_at: string | null;
}

export interface OfficerTicketsDto {
  officer: { id: number; name: string; campus: string; department: string };
  state: "open" | "completed";
  counts: KindCounts;
  /** True when there are more tickets than the list shows. */
  truncated: boolean;
  results: WorkloadTicket[];
}

export interface OfficerTicketsQuery {
  state: "open" | "completed";
  kind: "all" | "incident" | "service";
  period: WorkloadPeriod;
}

/** `GET /api/v1/team-workload/officers/<id>/tickets/` */
export async function fetchOfficerTickets(
  officerId: number,
  query: OfficerTicketsQuery,
  signal?: AbortSignal
): Promise<OfficerTicketsDto> {
  const { data } = await apiClient.get<OfficerTicketsDto>(
    `/team-workload/officers/${officerId}/tickets/`,
    { params: { ...query }, signal }
  );
  return data;
}

/** The five numbers on the summary cards that can be opened up. */
export type MetricKey = "open" | "awaiting" | "overdue" | "unassigned" | "completed";

/** A ticket behind a card: who has it, or `null` when nobody does yet. */
export interface MetricTicket extends WorkloadTicket {
  officer: { id: number; name: string } | null;
}

export interface MetricTicketsDto {
  metric: MetricKey;
  counts: KindCounts;
  /** True when there are more tickets than the list shows. */
  truncated: boolean;
  results: MetricTicket[];
}

/**
 * `GET /api/v1/team-workload/tickets/` — the tickets behind one summary card,
 * across every officer the page is showing (the same filters apply).
 */
export async function fetchMetricTickets(
  metric: MetricKey,
  kind: "all" | "incident" | "service",
  filters: WorkloadFilters,
  signal?: AbortSignal
): Promise<MetricTicketsDto> {
  const { data } = await apiClient.get<MetricTicketsDto>("/team-workload/tickets/", {
    params: cleanParams({ ...filters, metric, kind }),
    signal,
  });
  return data;
}
