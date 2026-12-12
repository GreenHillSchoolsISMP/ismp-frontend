import { useCallback, useEffect, useState } from 'react';
import { isRequestCancelled, toApiError } from '../../api/client';
import {
  fetchAllServiceEscalations,
  type ServiceEscalationDto,
} from '../../api/escalations';

/** The service requests nobody picked up in time, from the escalation queue. */
export function useServiceEscalations() {
  const [rows, setRows] = useState<ServiceEscalationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailure(null);
    fetchAllServiceEscalations(controller.signal)
      .then((page) => setRows(page.results))
      .catch((error: unknown) => {
        if (isRequestCancelled(error)) return;
        setFailure(
          toApiError(error).message || 'Could not load the service request escalations.'
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  /** Records the backend's answer after an escalation was acknowledged. */
  const markAcknowledged = useCallback(
    (id: number, answer: ServiceEscalationDto) =>
      setRows((current) =>
        current.map((row) =>
          row.id === id
            ? {
                ...row,
                acknowledged: true,
                acknowledged_at: answer.acknowledged_at,
                acknowledged_by_id: answer.acknowledged_by_id,
              }
            : row
        )
      ),
    []
  );

  return { rows, loading, failure, reload, markAcknowledged };
}
