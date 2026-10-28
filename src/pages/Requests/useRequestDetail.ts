import { useCallback, useEffect, useState } from 'react';
import { isApiError } from './apiErrors';
import { fetchRequestDetail, type DetailTarget } from './requestsApi';
import type { Ticket } from './requestTypes';

interface UseRequestDetailResult {
  /** The summary is shown immediately, then replaced by the full record. */
  detail: Ticket | null;
  loading: boolean;
  error: unknown;
  retry: () => void;
}

/**
 * Loads the full record for one request. The summary row from the list (passed
 * through router state) is used as the initial value so the page can render
 * straight away without a blank screen — important because the incident detail
 * endpoint is administrator-only and falls back to the tracking endpoint.
 */
export function useRequestDetail(
  target: DetailTarget | null,
  summary: Ticket | null = null
): UseRequestDetailResult {
  const [detail, setDetail] = useState<Ticket | null>(summary);
  const [loading, setLoading] = useState(Boolean(target));
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  const id = target?.id ?? null;
  const kind = target?.kind ?? null;

  useEffect(() => {
    if (!id) {
      setDetail(summary);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setError(null);

    fetchRequestDetail(kind ? { id, kind } : { id }, controller.signal)
      .then((full) => {
        if (!active) return;
        setDetail(full);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        if (isApiError(cause) && cause.code === 'aborted') return;
        setError(cause);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
    // `summary` only seeds the first paint; it must not re-trigger the fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, kind, attempt]);

  // Keep showing the row we already have while the detail request is in flight.
  useEffect(() => {
    if (summary) setDetail(summary);
  }, [summary]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return { detail, loading, error, retry };
}
