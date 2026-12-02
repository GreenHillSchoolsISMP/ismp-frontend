import { apiClient } from "./client";

/**
 * Is what a request form asks to book free at those times? Mirrors
 * `ismp-backend/ismp/booking_availability.py`.
 *
 * - `free`:    nothing confirmed gets in the way.
 * - `waiting`: free, but other requests are still waiting for an answer.
 * - `taken`:   a confirmed booking holds it; `message` says when it is booked
 *              and when it is next free.
 */
export type AvailabilityStatus = "free" | "waiting" | "taken";

export interface BookingAvailability {
  /** False when the request is not a booking, or the item is not on the register. */
  checked: boolean;
  status: AvailabilityStatus;
  message?: string;
  resource?: string;
  waiting?: number;
  booked_from?: string | null;
  booked_until?: string | null;
  next_free?: string | null;
}

export interface AvailabilityQuery {
  service: number | null;
  campus: number;
  title: string;
  details: Record<string, unknown>;
}

export async function checkBookingAvailability(
  query: AvailabilityQuery,
  signal?: AbortSignal
): Promise<BookingAvailability> {
  const { data } = await apiClient.post<BookingAvailability>(
    "/resources/availability/",
    query,
    { signal }
  );
  return data;
}
