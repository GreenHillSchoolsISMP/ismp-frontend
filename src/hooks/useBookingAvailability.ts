import { useEffect, useState } from "react";
import {
  checkBookingAvailability,
  type BookingAvailability,
} from "../api/bookingAvailability";

/** How long to wait after the last change before asking, so typing is not a request per key. */
export const AVAILABILITY_DELAY_MS = 450;

/** The pairs of questions that give a request its start and its end. */
const WINDOW_PAIRS: readonly (readonly [string, string])[] = [
  ["start", "end"],
  ["from", "until"],
  ["departure", "return"],
];

const hasWindow = (details: Record<string, unknown>): boolean =>
  WINDOW_PAIRS.some(
    ([from, until]) => Boolean(details[from]) && Boolean(details[until])
  );

interface Options {
  /** Only a service request can be a booking. */
  enabled: boolean;
  service: number | null;
  campus: string;
  title: string;
  details: Record<string, unknown>;
}

const NOT_CHECKED: BookingAvailability = { checked: false, status: "free" };

/**
 * Asks the server whether the item and times on a request form are free, a
 * moment after the person stops changing them. It never gets in the way: if
 * the check cannot be made the form simply carries on, and the server checks
 * again when the request is sent.
 */
export function useBookingAvailability({
  enabled,
  service,
  campus,
  title,
  details,
}: Options): { availability: BookingAvailability; checking: boolean } {
  const [availability, setAvailability] = useState<BookingAvailability>(NOT_CHECKED);
  const [checking, setChecking] = useState(false);
  // Changes in the answers, however many keys they touch, are one change.
  const detailsKey = JSON.stringify(details);

  useEffect(() => {
    if (!enabled || !campus || !hasWindow(details)) {
      setAvailability(NOT_CHECKED);
      setChecking(false);
      return;
    }
    const controller = new AbortController();
    setChecking(true);
    const timer = setTimeout(() => {
      checkBookingAvailability(
        { service, campus: Number(campus), title, details },
        controller.signal
      )
        .then((found) => setAvailability(found))
        .catch(() => {
          if (!controller.signal.aborted) setAvailability(NOT_CHECKED);
        })
        .finally(() => {
          if (!controller.signal.aborted) setChecking(false);
        });
    }, AVAILABILITY_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // `details` is covered by `detailsKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, service, campus, title, detailsKey]);

  return { availability, checking };
}
