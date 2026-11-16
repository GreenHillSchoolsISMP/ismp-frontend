import { describe, expect, it } from 'vitest';
import {
  auditFieldLabel,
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

  it('searches the changed field and the values around it', () => {
    const assigned = [
      entry({
        id: 'd',
        changedField: 'assigned_to',
        previousValue: 'ICT',
        newValue: 'Facilities',
      }),
    ];

    for (const search of ['assigned_to', 'assignee', 'facilities']) {
      expect(
        filterAuditEntries(assigned, { search, actionType: 'all' }).map(
          (row) => row.id
        )
      ).toEqual(['d']);
    }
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

  it('filters by actor and inclusive date range', () => {
    const datedRows = [
      entry({ id: 'before', occurredAt: '2026-11-03T12:00:00Z' }),
      entry({ id: 'start', occurredAt: '2026-11-04T12:00:00Z' }),
      entry({
        id: 'other-actor',
        actor: 'Supervisor A',
        occurredAt: '2026-11-04T15:00:00Z',
      }),
      entry({ id: 'end', occurredAt: '2026-11-05T12:00:00Z' }),
    ];

    expect(
      filterAuditEntries(datedRows, {
        search: '',
        actionType: 'all',
        actor: 'Officer B',
        startDate: '2026-11-04',
        endDate: '2026-11-04',
      }).map((row) => row.id)
    ).toEqual(['start']);
  });

  it('excludes entries without a valid timestamp when a date filter is set', () => {
    expect(
      filterAuditEntries(
        [entry({ occurredAt: '' })],
        { search: '', actionType: 'all', startDate: '2026-11-04' }
      )
    ).toEqual([]);
  });
});

describe('auditFieldLabel', () => {
  it('names the fields the log reports', () => {
    expect(auditFieldLabel('status')).toBe('Status');
    expect(auditFieldLabel('assigned_to')).toBe('Assignee');
    expect(auditFieldLabel('PRIORITY')).toBe('Priority');
  });

  it('turns an unknown key into a readable label', () => {
    expect(auditFieldLabel('sla_breach_reason')).toBe('Sla breach reason');
    expect(auditFieldLabel('Resolution-Summary')).toBe('Resolution summary');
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
        field_name: 'status',
        old_value: 'Pending',
        new_value: 'In Progress',
        created_at: '2026-11-04T10:30:00Z',
      })
    ).toEqual({
      id: 'server-42',
      ticketReference: 'INC-20261104-0014',
      ticketTitle: 'Projector down',
      actionType: 'status_changed',
      actionCode: 'status_change',
      actor: 'Officer B',
      summary: 'Moved to In Progress',
      changedField: 'status',
      previousValue: 'Pending',
      newValue: 'In Progress',
      occurredAt: '2026-11-04T10:30:00Z',
      source: 'server',
    });
  });

  it('reads the older field spellings too', () => {
    const row = normalizeServerEntry({
      id: 7,
      action: 'assigned',
      changed_field: 'assigned_to',
      previous_value: 'Nobody',
      value: 'Officer B',
    });

    expect(row.changedField).toBe('assigned_to');
    expect(row.previousValue).toBe('Nobody');
    expect(row.newValue).toBe('Officer B');
  });

  it('uses alternate before and after fields when primary values are empty', () => {
    const row = normalizeServerEntry({
      id: 12,
      action: 'status_change',
      field: 'status',
      old_value: '',
      before: 'Pending',
      new_value: null,
      after: 'In Progress',
    });

    expect(row.changedField).toBe('status');
    expect(row.previousValue).toBe('Pending');
    expect(row.newValue).toBe('In Progress');
  });

  it('preserves numeric and boolean audit values', () => {
    const row = normalizeServerEntry({
      id: 13,
      action: 'field_edited',
      old_value: 0,
      new_value: false,
    });

    expect(row.previousValue).toBe('0');
    expect(row.newValue).toBe('false');
  });

  it('reads the current ticket number and reason fields for a public creation', () => {
    const row = normalizeServerEntry({
      id: 9,
      ticket_number: 'INC-20261113-0035',
      action: 'TICKET_CREATED',
      actor_id: null,
      reason: 'Reported via the public form.',
    });

    expect(row.ticketReference).toBe('INC-20261113-0035');
    expect(row.actionType).toBe('created');
    expect(row.actor).toBe('Public report');
    expect(row.summary).toBe('Reported via the public form.');
  });

  it('attributes actorless non-creation events to the system', () => {
    const row = normalizeServerEntry({
      id: 10,
      action: 'STATUS_HISTORY_STARTED',
      actor_id: null,
    });

    expect(row.actor).toBe('System');
    expect(row.summary).toBe('Status history started');
  });

  it('prefers backend details over the status-history fallback', () => {
    const row = normalizeServerEntry({
      id: 11,
      action: 'STATUS_HISTORY_STARTED',
      summary: 'Status initialized to Open',
      reason: 'Audit initialization',
    });

    expect(row.summary).toBe('Status initialized to Open');
  });

  it('fills in the blanks instead of dropping the row', () => {
    const row = normalizeServerEntry({ id: 'abc', action: 'legacy_reindex' });

    expect(row.ticketReference).toBe('');
    expect(row.ticketTitle).toBeUndefined();
    expect(row.actionType).toBe('other');
    expect(row.actor).toBe('System');
    expect(row.summary).toBe('');
    expect(row.changedField).toBeUndefined();
    expect(row.previousValue).toBeUndefined();
    expect(row.newValue).toBeUndefined();
  });

  it('treats stringified nulls as no value', () => {
    const row = normalizeServerEntry({
      id: 8,
      action: 'status_change',
      field_name: ' ',
      old_value: 'null',
      new_value: 'Closed',
    });

    expect(row.changedField).toBeUndefined();
    expect(row.previousValue).toBeUndefined();
    expect(row.newValue).toBe('Closed');
  });
});
