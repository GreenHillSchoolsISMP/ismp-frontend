import { useEffect, useState } from 'react';
import { fetchFeedbackSummary, type FeedbackSummaryDto } from '../../api/feedback';
import { lastDaysPeriod } from '../../api/executiveReport';
import { isApiError } from '../Requests/apiErrors';
import { SUMMARY_DAYS } from './slaSummary';

/** How requesters rated the tickets resolved in the last 30 days. */
export function useFeedbackSummary() {
  const [summary, setSummary] = useState<FeedbackSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchFeedbackSummary(lastDaysPeriod(SUMMARY_DAYS), controller.signal)
      .then((data) => {
        if (!active) return;
        setSummary(data && typeof data.count === 'number' ? data : null);
        setFailed(!data || typeof data.count !== 'number');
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

  return { summary, loading, failed };
}
