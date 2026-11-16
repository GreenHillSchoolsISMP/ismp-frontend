import { useCallback, useEffect, useState } from 'react';
import {
  fetchOfficerQueue,
  type OfficerQueueItemDto,
  type OfficerQueueQuery,
} from '../../api/officer';
import { isRequestCancelled, toApiError } from '../../api/client';
import type { Technician } from '../../types';
import { techniciansFrom } from './supervisorTickets';

export interface UseQueueListResult<T> {
  /** `null` until the first answer arrives. */
  items: T[] | null;
  technicians: Technician[];
  /** How many tickets match in total, across every page. */
  total: number;
  loading: boolean;
  error: string | null;
  reload: () => void;
}

/**
 * One list from `GET /technician/queue/`. Pass a query and a mapper that are
 * defined outside the component, so they stay the same between renders.
 */
export function useQueueList<T>(
  query: OfficerQueueQuery,
  map: (item: OfficerQueueItemDto) => T
): UseQueueListResult<T> {
  const [items, setItems] = useState<T[] | null>(null);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const queryKey = JSON.stringify(query);
  const reload = useCallback(() => setAttempt((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    fetchOfficerQueue(JSON.parse(queryKey) as OfficerQueueQuery, controller.signal)
      .then((answer) => {
        setItems(answer.results.map(map));
        setTechnicians(techniciansFrom(answer.results));
        setTotal(answer.count);
      })
      .catch((cause: unknown) => {
        if (isRequestCancelled(cause, controller.signal)) return;
        setError(toApiError(cause).message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [queryKey, attempt, map]);

  return { items, technicians, total, loading, error, reload };
}