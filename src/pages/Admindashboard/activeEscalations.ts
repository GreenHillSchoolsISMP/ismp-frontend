import { useEffect, useState } from 'react';
import {
  fetchAllSlaEscalations,
  fetchSlaEscalations,
  type SlaEscalationDto,
} from '../../api/escalations';
import { errorMessage, isApiError } from '../Requests/apiErrors';

export interface ActiveEscalationRow {
  ticketNumber: string;
  title: string;
  department: string;
  campus: string;
  owner: string;
  tier: number;
  reason: string;
  note: string;
  escalatedBy: string;
  lastAt: string;
  events: number;
}

const FINISHED = new Set(['RESOLVED', 'CLOSED']);

/** One row per open ticket, showing its highest tier and that tier's latest event. */
export function groupActiveEscalations(events: SlaEscalationDto[]): ActiveEscalationRow[] {
  const byTicket = new Map<string, SlaEscalationDto[]>();
  for (const event of events) {
    if (FINISHED.has((event.incident_status ?? '').toUpperCase())) continue;
    const group = byTicket.get(event.incident_ticket_number);
    if (group) group.push(event);
    else byTicket.set(event.incident_ticket_number, [event]);
  }

  const time = (value: string) => Date.parse(value) || 0;
  const rows = [...byTicket.values()].map((group) => {
    const top = group.reduce((best, event) =>
      event.tier > best.tier ||
      (event.tier === best.tier && time(event.created_at) > time(best.created_at))
        ? event
        : best
    );
    const latest = group.reduce((a, b) => (time(b.created_at) > time(a.created_at) ? b : a));
    return {
      ticketNumber: top.incident_ticket_number,
      title: top.incident_title,
      department: top.incident_department || '—',
      campus: top.incident_campus || '—',
      owner: top.incident_assignee_name || 'Unassigned',
      tier: top.tier,
      reason: top.reason,
      note: top.note,
      escalatedBy: top.escalated_by_name,
      lastAt: latest.created_at,
      events: group.length,
    };
  });

  rows.sort((a, b) => b.tier - a.tier || time(b.lastAt) - time(a.lastAt));
  return rows;
}

export function useActiveEscalations(includeAllPages = false) {
  const [rows, setRows] = useState<ActiveEscalationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoading(true);

    (includeAllPages
      ? fetchAllSlaEscalations(controller.signal)
      : fetchSlaEscalations(controller.signal)
    )
      .then((page) => {
        if (!active) return;
        const results = Array.isArray(page.results) ? page.results : [];
        setRows(groupActiveEscalations(results));
        setTruncated(page.next !== null || page.count > results.length);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!active || (isApiError(cause) && cause.code === 'aborted')) return;
        setError(errorMessage(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt, includeAllPages]);

  return { rows, loading, error, truncated, retry: () => setAttempt((n) => n + 1) };
}
