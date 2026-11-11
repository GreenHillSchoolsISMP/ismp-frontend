import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchOfficerQueue, type OfficerQueueScope } from '../../api/officer';
import { isRequestCancelled, toApiError } from '../../api/client';
import { toOfficerQueueRow, type OfficerQueueRow } from './officerQueue';

export interface OfficerQueueFailure {
  message: string;
  status?: number | null;
  offline: boolean;
}

export interface UseOfficerQueueResult {
  rows: OfficerQueueRow[];
  /** The campus and department the backend answered for. */
  scope: OfficerQueueScope | null;
  loading: boolean;
  /** True while a reload runs on top of data already on screen. */
  reloading: boolean;
  failure: OfficerQueueFailure | null;
  reload: () => void;
  /** Puts a row answered by assign, accept or status back into the queue. */
  applyRow: (row: OfficerQueueRow) => void;
}

/**
 * The officer queue, straight from `GET /technician/queue/`. Nothing is loaded
 * while `enabled` is false, so the caller can hold the request back until the
 * session is signed in and its campus and department are known.
 */
export const useOfficerQueue = (enabled: boolean): UseOfficerQueueResult => {
  const [rows, setRows] = useState<OfficerQueueRow[]>([]);
  const [scope, setScope] = useState<OfficerQueueScope | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [reloading, setReloading] = useState(false);
  const [failure, setFailure] = useState<OfficerQueueFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const loadedOnce = useRef(false);

  const reload = useCallback(() => setAttempt((current) => current + 1), []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setFailure(null);
    if (loadedOnce.current) setReloading(true);
    else setLoading(true);

    fetchOfficerQueue({}, controller.signal)
      .then((answer) => {
        setRows(answer.results.map(toOfficerQueueRow));
        setScope(answer.scope ?? null);
        loadedOnce.current = true;
      })
      .catch((error: unknown) => {
        if (isRequestCancelled(error, controller.signal)) return;
        const apiError = toApiError(error);
        setFailure({
          message: apiError.message,
          status: apiError.status,
          offline: Boolean(apiError.offline),
        });
      })
      .finally(() => {
        if (controller.signal.aborted) return;
        setLoading(false);
        setReloading(false);
      });

    return () => controller.abort();
  }, [attempt, enabled]);

  const applyRow = useCallback((row: OfficerQueueRow) => {
    setRows((current) => current.map((item) => (item.id === row.id ? row : item)));
  }, []);

  return { rows, scope, loading, reloading, failure, reload, applyRow };
};
