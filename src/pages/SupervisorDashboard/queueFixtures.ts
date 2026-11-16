import type { OfficerQueueItemDto, OfficerQueueScope } from '../../api/officer';

/** Shared by the supervisor dashboard tests: a queue row and a queue answer. */

export const ADMIN_SCOPE: OfficerQueueScope = {
  role: 'Administrator',
  campus: null,
  department: null,
};

export function queueItem(
  overrides: Partial<OfficerQueueItemDto> = {}
): OfficerQueueItemDto {
  return {
    ticket_number: 'INC-1',
    kind: 'incident',
    title: 'Projector failure',
    status: 'OPEN',
    state: 'OPEN',
    state_label: 'Open',
    priority: 'P1',
    sla: '4 hours',
    required_by: null,
    category: 'IT',
    subcategory: 'Projector',
    location: 'Hall B',
    campus_id: 1,
    campus: 'Kibuli',
    department_id: 1,
    department: 'ICT',
    reported_by: 'Esther W.',
    assigned_to_id: null,
    assigned_to_name: '',
    accepted_at: null,
    auto_assigned: false,
    routing_reason: '',
    picked_up: false,
    suggested_for_me: false,
    suggested_for: [],
    was_reopened: false,
    created_at: new Date().toISOString(),
    age_days: 0,
    current_escalation_tier: null,
    sla_clock: 'running',
    sla_remaining_minutes: 120,
    sla_percent_elapsed: 10,
    ...overrides,
  };
}

export function serviceItem(
  overrides: Partial<OfficerQueueItemDto> = {}
): OfficerQueueItemDto {
  return queueItem({
    ticket_number: 'REQ-1',
    kind: 'service',
    title: 'Book a bus',
    subcategory: 'Bus booking',
    priority: null,
    sla: null,
    sla_clock: null,
    sla_remaining_minutes: null,
    sla_percent_elapsed: null,
    ...overrides,
  });
}

export function queueAnswer(
  results: OfficerQueueItemDto[],
  count = results.length
) {
  return { count, scope: ADMIN_SCOPE, results };
}