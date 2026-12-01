import { apiClient } from "./client";

/**
 * Bookings and the calendar: venues and teams reserved for a time. Mirrors
 * `ismp-backend/ismp/bookings.py`. The server decides what a person sees and
 * whether a booking clashes; the page only draws what it is given.
 */

export type BookingStatus = "RESERVED" | "ISSUED";

export interface Booking {
  id: number;
  resource_id: number;
  resource: string;
  code: string;
  campus_id: number;
  campus: string;
  department_id: number;
  department: string;
  title: string;
  notes: string;
  starts_at: string;
  ends_at: string | null;
  /** The setup time kept clear before and after, as it was when booked. */
  buffer_before_minutes: number;
  buffer_after_minutes: number;
  status: BookingStatus;
  /** From an approved request, or made straight on the calendar. */
  source: "request" | "direct";
  ticket_number: string;
  booked_by: string;
  reserved_at: string;
  over_capacity: boolean;
  override_reason: string;
}

export interface VenueToday {
  id: number;
  code: string;
  name: string;
  campus_id: number;
  campus: string;
  department_id: number;
  department: string;
  booked_now: boolean;
  today: { id: number; title: string; starts_at: string; ends_at: string | null }[];
  buffer_before_minutes: number;
  buffer_after_minutes: number;
}

export interface CalendarDto {
  from: string;
  to: string;
  scope: { role: string; can_book: boolean; can_override: boolean };
  venues: VenueToday[];
  bookings: Booking[];
  recent: Booking[];
}

/** Who holds a time that a new booking would clash with. */
export interface Clash {
  ticket_number: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
}

export interface NewBooking {
  resource: number;
  title: string;
  starts_at: string;
  ends_at: string;
  notes?: string;
  /** Booking over a clash: why. Only a head or an administrator may. */
  override_reason?: string;
}

export interface SchedulingRule {
  department_id: number;
  department: string;
  buffer_before_minutes: number;
  buffer_after_minutes: number;
  /** True while the department has not set its own. */
  is_default: boolean;
  can_edit: boolean;
}

/** `GET /api/v1/bookings/calendar/` */
export async function fetchCalendar(
  range: { from: string; to: string; campus?: string },
  signal?: AbortSignal
): Promise<CalendarDto> {
  const params: Record<string, string> = { from: range.from, to: range.to };
  if (range.campus) params.campus = range.campus;
  const { data } = await apiClient.get<CalendarDto>("/bookings/calendar/", { params, signal });
  return data;
}

/** `POST /api/v1/bookings/` — a clash answers 409 with who holds the time. */
export async function createBooking(payload: NewBooking): Promise<Booking> {
  const { data } = await apiClient.post<Booking>("/bookings/", payload);
  return data;
}

/** `POST /api/v1/bookings/<id>/cancel/` */
export async function cancelBooking(id: number, reason: string): Promise<Booking> {
  const { data } = await apiClient.post<Booking>(`/bookings/${id}/cancel/`, { reason });
  return data;
}

/** `GET /api/v1/scheduling-rules/` */
export async function fetchSchedulingRules(
  signal?: AbortSignal
): Promise<{ default_minutes: number; results: SchedulingRule[] }> {
  const { data } = await apiClient.get<{ default_minutes: number; results: SchedulingRule[] }>(
    "/scheduling-rules/",
    { signal }
  );
  return data;
}

/** `PATCH /api/v1/scheduling-rules/<department>/` */
export async function updateSchedulingRule(
  departmentId: number,
  payload: { buffer_before_minutes: number; buffer_after_minutes: number }
): Promise<SchedulingRule> {
  const { data } = await apiClient.patch<SchedulingRule>(`/scheduling-rules/${departmentId}/`, payload);
  return data;
}
