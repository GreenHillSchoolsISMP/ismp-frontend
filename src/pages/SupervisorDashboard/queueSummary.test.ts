import { describe, expect, it } from 'vitest';
import type { OfficerQueueSummaryDto } from '../../api/officer';
import { summaryNumbers } from './queueSummary';

function summary(
  overrides: Partial<OfficerQueueSummaryDto> = {}
): OfficerQueueSummaryDto {
  return {
    total: 20,
    suggested_for_me: 0,
    sla_breached: 3,
    sla_at_risk: 2,
    resolved_today: 4,
    states: [
      { state: 'OPEN', label: 'Open', count: 7 },
      { state: 'IN_PROGRESS', label: 'In Progress', count: 5 },
      { state: 'RESOLVED', label: 'Resolved', count: 6 },
      { state: 'CLOSED', label: 'Closed', count: 2 },
    ],
    ...overrides,
  };
}

describe('summaryNumbers', () => {
  it('counts open and in-progress tickets as active', () => {
    expect(summaryNumbers(summary()).active).toBe(12);
  });

  it('passes the SLA and resolved-today counts through', () => {
    const numbers = summaryNumbers(summary());

    expect(numbers.breached).toBe(3);
    expect(numbers.atRisk).toBe(2);
    expect(numbers.resolvedToday).toBe(4);
  });

  it('treats a missing state as zero', () => {
    const numbers = summaryNumbers(
      summary({ states: [{ state: 'OPEN', label: 'Open', count: 7 }] })
    );

    expect(numbers.active).toBe(7);
  });
});