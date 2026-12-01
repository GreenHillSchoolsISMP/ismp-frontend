import { apiClient } from "./client";

/**
 * The overview: the numbers an officer or a head starts the day with. Mirrors
 * `ismp-backend/ismp/overview.py`. Everything is counted on the server for one
 * department; the page only draws it.
 */

export type NeededState = "overdue" | "soon" | "later" | "none";

export interface OverviewScope {
  role: string;
  department_id: number | null;
  department: string | null;
  campus_id: number | null;
  campus: string | null;
  /** An administrator may pick a department; a head or administrator a campus. */
  can_pick_department: boolean;
  can_pick_campus: boolean;
}

export interface OverviewCards {
  awaiting: { count: number; soon: number };
  work_orders: { open: number; due_by_tomorrow: number; overdue: number };
  utilisation: { percent: number | null; allocated: number; total: number };
  returns: { due: number; overdue: number; due_today: number };
}

export interface ActivityPoint {
  date: string;
  label: string;
  received: number;
  completed: number;
}

export interface MixItem {
  label: string;
  count: number;
  percent: number;
}

export interface AttentionRow {
  ticket_number: string;
  title: string;
  category: string;
  requested_by: string;
  requester_department: string;
  department: string;
  campus: string;
  created_at: string;
  required_by: string | null;
  needed: NeededState;
  stage: string;
}

export interface UpcomingBooking {
  id: number;
  title: string;
  resource: string;
  campus: string;
  starts_at: string;
  ends_at: string | null;
}

export type AlertKind = "overdue_return" | "overdue_work_order" | "capacity";

export interface OverviewAlert {
  kind: AlertKind;
  label: string;
  detail: string;
  link: string;
}

export interface OverviewDto {
  scope: OverviewScope;
  cards: OverviewCards;
  activity: { days: number; points: ActivityPoint[] };
  mix: { total: number; items: MixItem[] };
  attention: AttentionRow[];
  bookings: UpcomingBooking[];
  alerts: OverviewAlert[];
  /** Ready for the menu; not drawn yet. */
  badges: { service_requests: number; work_orders: number };
}

export interface OverviewFilters {
  department?: string;
  campus?: string;
  days?: 7 | 30;
}

/** `GET /api/v1/overview/` */
export async function fetchOverview(filters: OverviewFilters, signal?: AbortSignal): Promise<OverviewDto> {
  const params: Record<string, string> = {};
  if (filters.department) params.department = filters.department;
  if (filters.campus) params.campus = filters.campus;
  if (filters.days) params.days = String(filters.days);
  const { data } = await apiClient.get<OverviewDto>("/overview/", { params, signal });
  return data;
}
