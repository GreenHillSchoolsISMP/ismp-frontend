import { AlertTriangle, Info } from "lucide-react";
import type { BookingAvailability } from "../../../api/bookingAvailability";

interface Props {
  availability: BookingAvailability;
}

/**
 * What the form says once the item and times are known and not simply free:
 * a red error when confirmed bookings hold it, a softer note when other
 * requests are still waiting for an answer.
 */
export function BookingAvailabilityNotice({ availability }: Props) {
  if (!availability.checked || !availability.message) return null;
  if (availability.status === "taken") {
    return (
      <div className="booking-notice booking-notice--taken" role="alert" data-testid="booking-taken">
        <AlertTriangle size={16} aria-hidden="true" />
        <p>{availability.message}</p>
      </div>
    );
  }
  if (availability.status === "waiting") {
    return (
      <div className="booking-notice booking-notice--waiting" role="status" data-testid="booking-waiting">
        <Info size={16} aria-hidden="true" />
        <p>{availability.message}</p>
      </div>
    );
  }
  return null;
}
