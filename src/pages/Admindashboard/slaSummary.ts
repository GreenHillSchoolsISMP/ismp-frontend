import { useEffect, useState } from 'react';
import {
  fetchExecutiveReport,
  lastDaysPeriod,
  type ExecutiveSlaTotals,
} from '../../api/executiveReport';
import { isApiError } from '../Requests/apiErrors';

export const SUMMARY_DAYS = 30;

/** The incident SLA totals of the last 30 days, from the executive report. */
export function useSlaSummary() {
  const [sla, setSla] = useState<ExecutiveSlaTotals | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchExecutiveReport(lastDaysPeriod(SUMMARY_DAYS), controller.signal)
      .then((report) => {
        if (!active) return;
        const totals = report?.totals?.sla;
        setSla(totals ?? null);
        setFailed(!totals);
      })
      .catch((cause: unknown) => {
        if (!active || (isApiError(cause) && cause.code === 'aborted')) return;
        setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return { sla, loading, failed };
}