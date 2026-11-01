import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecentTicket } from '../types';
import { DEFAULT_SLA_CONFIGURATION } from './slaConfiguration';

const ticket: RecentTicket = {
  id: 'INC-TEST',
  title: 'Unresolved test ticket',
  description: 'A test ticket for SLA escalation.',
  department: 'ICT',
  campus: 'Kibuli Campus',
  priority: 'High',
  status: 'Pending',
  reportedBy: 'Test reporter',
  reportedOn: '0m ago',
  createdAt: '2026-10-26T05:00:00.000Z',
};

describe('automatic ticket escalation', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.resetModules();
  });

  it('advances through all three tiers at multiples of the configured working-time SLA', async () => {
    const { synchronizeTicketEscalations } = await import('./ticketEscalations');
    const start = Date.parse(ticket.createdAt!);

    synchronizeTicketEscalations([ticket], DEFAULT_SLA_CONFIGURATION, start + 5 * 60 * 60_000);
    let records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(1);
    expect(records[0].history).toHaveLength(1);
    expect(records[0].history[0].occurredAt).toBe('2026-10-26T09:00:00.000Z');

    synchronizeTicketEscalations([ticket], DEFAULT_SLA_CONFIGURATION, start + 9 * 60 * 60_000);
    synchronizeTicketEscalations([ticket], DEFAULT_SLA_CONFIGURATION, Date.parse('2026-10-27T12:00:00.000Z'));
    records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(3);
    expect(records[0].history.map((event: { tier: number }) => event.tier)).toEqual([1, 2, 3]);
    expect(records[0].history[1].occurredAt).toBe('2026-10-26T13:00:00.000Z');
    expect(records[0].history[2].occurredAt).toBe('2026-10-27T08:00:00.000Z');
  });

  it('counts configured work hours only and does not advance resolved tickets', async () => {
    const { synchronizeTicketEscalations } = await import('./ticketEscalations');
    const fridayTicket = { ...ticket, createdAt: '2026-10-30T14:00:00.000Z' };

    synchronizeTicketEscalations(
      [fridayTicket],
      DEFAULT_SLA_CONFIGURATION,
      Date.parse('2026-11-01T12:00:00.000Z')
    );
    let records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(0);

    synchronizeTicketEscalations(
      [{ ...fridayTicket, status: 'Resolved' }],
      DEFAULT_SLA_CONFIGURATION,
      Date.parse('2026-11-02T12:00:00.000Z')
    );
    records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(0);

    synchronizeTicketEscalations(
      [fridayTicket],
      DEFAULT_SLA_CONFIGURATION,
      Date.parse('2026-11-02T10:00:00.000Z')
    );
    records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(1);
    expect(records[0].history[0].occurredAt).toBe('2026-11-02T09:00:00.000Z');
  });

  it('skips configured holidays when calculating an escalation deadline', async () => {
    const { synchronizeTicketEscalations } = await import('./ticketEscalations');
    const configuration = {
      ...DEFAULT_SLA_CONFIGURATION,
      holidays: [{ date: '2026-10-26', name: 'School holiday' }],
    };

    synchronizeTicketEscalations(
      [ticket],
      configuration,
      Date.parse('2026-10-26T12:00:00.000Z')
    );
    let records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(0);

    synchronizeTicketEscalations(
      [ticket],
      configuration,
      Date.parse('2026-10-27T09:00:00.000Z')
    );
    records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(1);
    expect(records[0].history[0].occurredAt).toBe('2026-10-27T09:00:00.000Z');
  });

  it('does not duplicate history when synchronization runs repeatedly', async () => {
    const { synchronizeTicketEscalations } = await import('./ticketEscalations');
    const now = Date.parse('2026-10-26T10:00:00.000Z');

    synchronizeTicketEscalations([ticket], DEFAULT_SLA_CONFIGURATION, now);
    synchronizeTicketEscalations([ticket], DEFAULT_SLA_CONFIGURATION, now + 60_000);

    const records = JSON.parse(window.localStorage.getItem('ismp.ticket-escalations.v1') ?? '[]');
    expect(records[0].currentTier).toBe(1);
    expect(records[0].history).toHaveLength(1);
  });
});
