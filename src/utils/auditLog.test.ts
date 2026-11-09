import { describe, expect, it } from 'vitest';
import {
  filterAuditEntries,
  normalizeServerEntry,
  sortAuditEntries,
  toAuditAction,
  type AuditEntry,
} from './auditLog';

const entry = (overrides: Partial<AuditEntry>): AuditEntry => ({
  id: 'entry-1',
  ticketReference: 'INC-20261104-0014',
  actionType: 'status_changed',
  actor: 'Officer B',
  summary: 'Status set to In Progress',
  occurredAt: '2026-11-04T09:00:00Z',
  source: 'server',
  ...overrides,
});

describe('toAuditAction', () => {
  it('maps the backend action names onto the viewer taxonomy', () => {
    expect(toAuditAction('status_change')).toBe('status_changed');
    expect(toAuditAction('PRIORITY')).toBe('priority_changed');
    expect(toAuditAction(' transferred ')).toBe('transferred');
    expect(toAuditAction('work_note')).toBe('work_note_added');
  });

  it('keeps an unknown action visible as "other"', () => {
    expect(toAuditAction('legacy_reindex')).toBe('other');
    expect(toAuditAction(undefined)).toBe('other');
  });
});

describe('sortAuditEntries', () => {
  it('puts the newest change first and leaves the input untouched', () => {
    const input = [
      entry({ id: 'old', occurredAt: '2026-11-01T08:00:00Z' }),
      entry({ id: 'new', occurredAt: '2026-11-04T10:30:00Z' }),
      entry({ id: 'middle', occurredAt: '2026-11-03T12:00:00Z' }),
    ];

    expect(sortAuditEntries(input).map((row) => row.id)).toEqual([
      'new',
      'middle',
      'old',
    ]);
    expect(input.map((row) => row.id)).toEqual(['old', 'new', 'middle']);
  });
});

describe('filterAuditEntries', () => {
  const rows = [
    entry({ id: 'a', ticketReference: 'INC-20261104-0014' }),
    entry({
      id: 'b',
      ticketReference: 'INC-20261104-0019',
      actionType: 'commented',
      actor: 'Supervisor A',
      summary: 'Follow-up: technician dispatched',
    }),
    entry({
      id: 'c',
      ticketReference: 'INC-20261103-0006',
      actionType: 'work_note_added',
      actor: 'Officer B',
      summary: 'Replaced the power supply',
      ticketTitle: 'Projector down',
    }),
  ];

  it('returns everything when nothing is asked for', () => {
    expect(filterAuditEntries(rows, { search: '   ', actionType: 'all' })).toHaveLength(3);
  });

  it('searches the ticket reference, the person and the details', () => {
    const ids = (search: string) =>
      filterAuditEntries(rows, { search, actionType: 'all' }).map((row) => row.id);

    expect(ids('0019')).toEqual(['b']);
    expect(ids('supervisor')).toEqual(['b']);
    expect(ids('power supply')).toEqual(['c']);
    expect(ids('projector')).toEqual(['c']);
  });

  it('searches the action label too', () => {
    expect(
      filterAuditEntries(rows, { search: 'work note', actionType: 'all' }).map(
        (row) => row.id
      )
    ).toEqual(['c']);
  });

  it('narrows by action type and combines with the search', () => {
    expect(
      filterAuditEntries(rows, { search: '', actionType: 'commented' }).map(
        (row) => row.id
      )
    ).toEqual(['b']);

    expect(
      filterAuditEntries(rows, {
        search: 'Officer B',
        actionType: 'commented',
      })
    ).toEqual([]);
  });
});

describe('normalizeServerEntry', () => {
  it('maps a backend row onto the table shape', () => {
    expect(
      normalizeServerEntry({
        id: 42,
        ticket_reference: '  INC-20261104-0014 ',
        ticket_title: 'Projector down',
        action: 'status_change',
        actor_name: 'Officer B',
        summary: 'Moved to In Progress',
        created_at: '2026-11-04T10:30:00Z',
      })
    ).toEqual({
      id: 'server-42',
      ticketReference: 'INC-20261104-0014',
      ticketTitle: 'Projector down',
      actionType: 'status_changed',
      actor: 'Officer B',
      summary: 'Moved to In Progress',
      occurredAt: '2026-11-04T10:30:00Z',
      source: 'server',
    });
  });

  it('fills in the blanks instead of dropping the row', () => {
    const row = normalizeServerEntry({ id: 'abc', action: 'legacy_reindex' });

    expect(row.ticketReference).toBe('');
    expect(row.ticketTitle).toBeUndefined();
    expect(row.actionType).toBe('other');
    expect(row.actor).toBe('Unknown');
    expect(row.summary).toBe('');
  });
});
