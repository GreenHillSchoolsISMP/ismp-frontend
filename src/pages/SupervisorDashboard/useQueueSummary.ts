import { useCallback, useEffect, useState } from 'react';
import { fetchQueueSummary } from '../../api/officer';
import { isRequestCancelled, toApiError } from '../../api/client';
import { summaryNumbers, type QueueSummaryNumbers } from './queueSummary';

export interface UseQueueSummaryResult {
  /** `null` until the first answer arrives, and after a failure. */
  numbers: QueueSummaryNumbers | null;
  loading: boolean;
  /** A readable message when the numbers could not be loaded. */
  error: string | null;
  reload: () => void;
}

/** The supervisor dashboard cards, straight from `GET /technician/queue/summary/`. */
export function useQueueSummary(): UseQueueSummaryResult {
  const [numbers, setNumbers] = useState<QueueSummaryNumbers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchQueueSummary(controller.signal)
      .then((summary) => setNumbers(summaryNumbers(summary)))
      .catch((cause: unknown) => {
        if (isRequestCancelled(cause, controller.signal)) return;
        setNumbers(null);
        setError(toApiError(cause).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  return { numbers, loading, error, reload };
}