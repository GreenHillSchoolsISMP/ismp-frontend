import type { OfficerQueueSummaryDto } from '../../api/officer';

/** The four numbers on the supervisor dashboard cards. */
export interface QueueSummaryNumbers {
  /** Open plus in progress. */
  active: number;
  /** Running tickets whose SLA deadline has passed. */
  breached: number;
  /** Running tickets that have used 75% or more of their SLA time. */
  atRisk: number;
  resolvedToday: number;
}

export function summaryNumbers(
  summary: OfficerQueueSummaryDto
): QueueSummaryNumbers {
  const inState = (state: string) =>
    summary.states.find((entry) => entry.state === state)?.count ?? 0;

  return {
    active: inState('OPEN') + inState('IN_PROGRESS'),
    breached: summary.sla_breached ?? 0,
    atRisk: summary.sla_at_risk ?? 0,
    resolvedToday: summary.resolved_today ?? 0,
  };
}