import { useCallback, useEffect, useRef, useState } from 'react';
import { isRequestCancelled, toApiError } from '../../api/client';
import { fetchOfficerQueue } from '../../api/officer';
import { fetchSlaEscalations } from '../../api/escalations';
import {
  fromQueueItem,
  fromSlaEscalation,
  sortEscalations,
  type EscalationRow,
} from './escalationRows';

/** Which endpoint answers the signed-in role's escalations. */
export type EscalationSource = 'sla' | 'queue';

/**
 * Supervisors, Department Heads and Administrators all read
 * `/technician/sla-escalations/`: a supervisor sees their campus and
 * department, a head sees Tier 3 for their department on every campus, and an
 * administrator sees everything. Any other role falls back to the queue.
 */
export const escalationSourceForRole = (role: string): EscalationSource =>
  role === 'Department Supervisor' ||
  role === 'Department Head' ||
  role === 'Administrator'
    ? 'sla'
    : 'queue';

/**
 * Whether the role's endpoint needs a campus and department to answer with
 * anything. A supervisor is scoped by both, a head by its department, and an
 * administrator is not scoped at all.
 */
export const scopeIsComplete = (role: string, campus: string, department: string) => {
  if (role === 'Department Supervisor') return Boolean(campus && department);
  if (role === 'Department Head') return Boolean(department);
  return true;
};

export interface EscalationFailure {
  message: string;
  status?: number | null;
  offline: boolean;
}

export interface UseEscalationsResult {
  rows: EscalationRow[];
  loading: boolean;
  /** True while a reload runs on top of data already on screen. */
  reloading: boolean;
  failure: EscalationFailure | null;
  reload: () => void;
  /** Records the backend's answer after the ticket was accepted. */
  markAccepted: (key: string, assigneeId?: number | null) => void;
  /**
   * Takes a row off the list. Reassigning hands the ticket to someone else, so
   * it no longer belongs in "escalations addressed to me".
   */
  dropRow: (key: string) => void;
}

/**
 * The escalations addressed to the signed-in role, straight from the backend.
 * Nothing is loaded while `enabled` is false, so the caller can hold the
 * request back until the session is signed in and its scope is known.
 */
export const useEscalations = (
  enabled: boolean,
  source: EscalationSource
): UseEscalationsResult => {
  const [rows, setRows] = useState<EscalationRow[]>([]);
  const [loading, setLoading] = useState(enabled);
  const [reloading, setReloading] = useState(false);
  const [failure, setFailure] = useState<EscalationFailure | null>(null);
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

    const request =
      source === 'sla'
        ? fetchSlaEscalations(controller.signal).then((answer) =>
            answer.results.map(fromSlaEscalation)
          )
        : fetchOfficerQueue({}, controller.signal).then((answer) =>
            answer.results
              .map(fromQueueItem)
              .filter((row): row is EscalationRow => row !== null)
          );

    request
      .then((answered) => {
        setRows(sortEscalations(answered));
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
  }, [attempt, enabled, source]);

  const markAccepted = useCallback((key: string, assigneeId?: number | null) => {
    setRows((current) =>
      current.map((row) =>
        row.key === key
          ? {
              ...row,
              acknowledged: true,
              acknowledgedById:
                typeof assigneeId === 'number' ? assigneeId : row.acknowledgedById,
            }
          : row
      )
    );
  }, []);

  const dropRow = useCallback((key: string) => {
    setRows((current) => current.filter((row) => row.key !== key));
  }, []);

  return { rows, loading, reloading, failure, reload, markAccepted, dropRow };
};
