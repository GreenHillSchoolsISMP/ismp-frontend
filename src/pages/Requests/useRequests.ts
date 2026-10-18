import { useCallback, useEffect, useState } from 'react';
import { isApiError } from './apiErrors';
import { fetchRequests } from './requestsApi';
import type { TicketListResult, TicketQuery } from './requestTypes';

interface UseRequestsResult {
  data: TicketListResult | null;
  /** True while any request is in flight (including refreshes). */
  loading: boolean;
  /** True only on the very first load, when there is nothing to show yet. */
  isInitialLoading: boolean;
  error: unknown;
  lastUpdatedAt: Date | null;
  retry: () => void;
}

/**
 * Loads one page of request history from the live backend. Every filter change
 * triggers a new request; the previous one is aborted so out-of-order
 * responses can never overwrite newer results.
 */
export function useRequests(query: TicketQuery): UseRequestsResult {
  const [data, setData] = useState<TicketListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [attempt, setAttempt] = useState(0);

  // Serialised so the effect only re-runs when a value actually changes.
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    const controller = new AbortController();
    const parsed = JSON.parse(queryKey) as TicketQuery;

    let active = true;
    setLoading(true);

    fetchRequests(parsed, controller.signal)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError(null);
        setLastUpdatedAt(new Date());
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
  }, [queryKey, attempt]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  return {
    data,
    loading,
    isInitialLoading: loading && data === null,
    error,
    lastUpdatedAt,
    retry,
  };
}
