import { describe, expect, it } from 'vitest';
import type { OfficerQueueItemDto } from '../../api/officer';
import {
  slaStatusOf,
  techniciansFrom,
  toSupervisorIncident,
  toSupervisorTicket,
} from './supervisorTickets';

function item(overrides: Partial<OfficerQueueItemDto> = {}): OfficerQueueItemDto {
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

describe('slaStatusOf', () => {
  it('is breached once a running clock goes past its deadline', () => {
    expect(slaStatusOf(item({ sla_remaining_minutes: -5 }))).toBe('Breached');
  });

  it('is at risk from 75% of the time used', () => {
    expect(slaStatusOf(item({ sla_percent_elapsed: 75 }))).toBe('At Risk');
    expect(slaStatusOf(item({ sla_percent_elapsed: 74.9 }))).toBe('On Track');
  });

  it('is on track for a paused clock even when it is overdue', () => {
    expect(
      slaStatusOf(item({ sla_clock: 'paused', sla_remaining_minutes: -60 }))
    ).toBe('On Track');
  });

  it('is on track when the ticket has no SLA clock', () => {
    expect(slaStatusOf(item({ sla_clock: null }))).toBe('On Track');
  });
});

describe('toSupervisorIncident', () => {
  it('uses the priority names, not the codes', () => {
    expect(toSupervisorIncident(item({ priority: 'P1' })).priority).toBe('Critical');
    expect(toSupervisorIncident(item({ priority: 'P2' })).priority).toBe('High');
    expect(toSupervisorIncident(item({ priority: 'P3' })).priority).toBe('Medium');
    expect(toSupervisorIncident(item({ priority: 'P4' })).priority).toBe('Low');
  });

  it('carries the assignee id as text, and none when nobody holds it', () => {
    expect(toSupervisorIncident(item({ assigned_to_id: 7 })).assigneeId).toBe('7');
    expect(toSupervisorIncident(item()).assigneeId).toBeUndefined();
  });

  it('marks a ticket escalated once it has a tier', () => {
    expect(toSupervisorIncident(item({ current_escalation_tier: 2 })).escalated).toBe(true);
    expect(toSupervisorIncident(item()).escalated).toBe(false);
  });

  it('states the resolution target from the SLA', () => {
    expect(toSupervisorIncident(item({ sla: '4 hours' })).resolutionTarget).toBe(
      'Within 4 hours'
    );
  });
});

describe('toSupervisorTicket', () => {
  it('keeps who reported it and where', () => {
    const ticket = toSupervisorTicket(item());

    expect(ticket.id).toBe('INC-1');
    expect(ticket.reportedBy).toBe('Esther W.');
    expect(ticket.campus).toBe('Kibuli');
  });
});

describe('techniciansFrom', () => {
  it('lists each assignee once, by the name the server gave', () => {
    const list = techniciansFrom([
      item({ assigned_to_id: 7, assigned_to_name: 'Ann Officer' }),
      item({ assigned_to_id: 7, assigned_to_name: 'Ann Officer' }),
      item({ assigned_to_id: 9, assigned_to_name: 'Ben Tech' }),
      item(),
    ]);

    expect(list).toEqual([
      { id: '7', name: 'Ann Officer' },
      { id: '9', name: 'Ben Tech' },
    ]);
  });
});