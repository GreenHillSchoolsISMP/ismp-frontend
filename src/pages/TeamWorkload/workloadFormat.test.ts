import { describe, expect, it } from 'vitest';
import type { KindCounts, WorkloadOfficer } from '../../api/teamWorkload';
import {
  breakdown,
  buildCsv,
  csvCell,
  formatHours,
  loadLevel,
  pick,
  sortOfficers,
} from './workloadFormat';

const counts = (incidents: number, service_requests: number): KindCounts => ({
  incidents,
  service_requests,
  total: incidents + service_requests,
});

function officer(name: string, extra: Partial<WorkloadOfficer> = {}): WorkloadOfficer {
  return {
    id: name.length,
    name,
    email: `${name.toLowerCase().replace(/\W/g, '')}@greenhill.test`,
    campus_id: 1,
    campus: 'Kibuli',
    department_id: 1,
    department: 'ICT',
    is_available: true,
    ticket_cap: null,
    at_cap: false,
    last_login_at: null,
    open: counts(0, 0),
    awaiting_acceptance: counts(0, 0),
    overdue: counts(0, 0),
    completed: counts(0, 0),
    avg_resolution_hours: { incidents: null, service_requests: null, overall: null },
    ...extra,
  };
}

describe('pick and breakdown', () => {
  it('reads a number for both kinds or for one', () => {
    const open = counts(3, 2);

    expect(pick(open, 'all')).toBe(5);
    expect(pick(open, 'incidents')).toBe(3);
    expect(pick(open, 'service_requests')).toBe(2);
  });

  it('keeps incidents and requests apart in words', () => {
    expect(breakdown(counts(3, 2))).toBe('3 incidents · 2 requests');
    expect(breakdown(counts(1, 1))).toBe('1 incident · 1 request');
    expect(breakdown(counts(0, 0))).toBe('0 incidents · 0 requests');
  });
});

describe('formatHours', () => {
  it('says minutes, hours or days as fits', () => {
    expect(formatHours(null)).toBe('—');
    expect(formatHours(0.25)).toBe('15 min');
    expect(formatHours(0.001)).toBe('1 min');
    expect(formatHours(5.46)).toBe('5.5 h');
    expect(formatHours(30)).toBe('30 h');
    expect(formatHours(72)).toBe('3 days');
    expect(formatHours(100)).toBe('4.2 days');
  });
});

describe('sortOfficers', () => {
  const people = [
    officer('Beth', { open: counts(1, 0), overdue: counts(0, 2), avg_resolution_hours: { incidents: 10, service_requests: null, overall: 10 } }),
    officer('Adam', { open: counts(2, 3), avg_resolution_hours: { incidents: null, service_requests: null, overall: null } }),
    officer('Cleo', { open: counts(2, 3), overdue: counts(1, 0), avg_resolution_hours: { incidents: 4, service_requests: 20, overall: 6 } }),
  ];
  const order = (list: WorkloadOfficer[]) => list.map((o) => o.name);

  it('sorts by name either way', () => {
    expect(order(sortOfficers(people, 'name', 'asc', 'all'))).toEqual(['Adam', 'Beth', 'Cleo']);
    expect(order(sortOfficers(people, 'name', 'desc', 'all'))).toEqual(['Cleo', 'Beth', 'Adam']);
  });

  it('sorts by a number, and ties fall back to the name', () => {
    expect(order(sortOfficers(people, 'open', 'desc', 'all'))).toEqual(['Adam', 'Cleo', 'Beth']);
    expect(order(sortOfficers(people, 'open', 'asc', 'all'))).toEqual(['Beth', 'Adam', 'Cleo']);
  });

  it('sorts by what the chosen kind shows', () => {
    // Looking at incidents only: Adam and Cleo have 2, Beth has 1.
    expect(order(sortOfficers(people, 'open', 'desc', 'incidents'))).toEqual(['Adam', 'Cleo', 'Beth']);
    // Looking at requests only: Adam and Cleo have 3, Beth has none.
    expect(order(sortOfficers(people, 'overdue', 'desc', 'service_requests'))).toEqual(['Beth', 'Adam', 'Cleo']);
  });

  it('puts an unknown time last whichever way it is sorted', () => {
    expect(order(sortOfficers(people, 'time', 'asc', 'all'))).toEqual(['Cleo', 'Beth', 'Adam']);
    expect(order(sortOfficers(people, 'time', 'desc', 'all'))).toEqual(['Beth', 'Cleo', 'Adam']);
  });

  it('does not change the list it was given', () => {
    const before = order(people);
    sortOfficers(people, 'name', 'desc', 'all');
    expect(order(people)).toEqual(before);
  });
});

describe('csv', () => {
  it('quotes what needs it', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, b')).toBe('"a, b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell(4)).toBe('4');
    expect(csvCell(null)).toBe('');
    expect(csvCell(true)).toBe('true');
  });

  it('makes anything a spreadsheet would run as a formula plain text', () => {
    for (const risky of ['=SUM(A1)', '+1', '-1', '@cmd', '\tx']) {
      expect(csvCell(risky).startsWith("'") || csvCell(risky).startsWith('"\'')).toBe(true);
    }
  });

  it('writes every officer with both kinds apart', () => {
    const text = buildCsv(
      [
        officer('Olivia O', {
          ticket_cap: 6,
          open: counts(3, 2),
          awaiting_acceptance: counts(1, 1),
          overdue: counts(1, 0),
          completed: counts(4, 6),
          avg_resolution_hours: { incidents: 24, service_requests: 35, overall: 30.5 },
        }),
        officer('=Evil', { is_available: false }),
      ],
      'Last 30 days'
    );
    const lines = text.split('\r\n');

    expect(lines[0]).toBe('Team workload,Last 30 days');
    expect(lines[1]).toContain('Open incidents,Open service requests,Open total');
    expect(lines[2]).toBe(
      'Olivia O,olivia.o@greenhill.test'.replace('olivia.o', 'oliviao') +
        ',Kibuli,ICT,Yes,6,3,2,5,1,1,1,0,4,6,10,30.5'
    );
    expect(lines[3].startsWith("'=Evil")).toBe(true);
    expect(lines[3]).toContain(',No,');
  });
});

describe('loadLevel', () => {
  it('colours a bar by how full the officer is', () => {
    expect(loadLevel(2, 10)).toBe('ok');
    expect(loadLevel(7, 10)).toBe('warn');
    expect(loadLevel(9, 10)).toBe('warn');
    expect(loadLevel(10, 10)).toBe('full');
    expect(loadLevel(12, 10)).toBe('full');
    expect(loadLevel(50, null)).toBe('plain');
  });
});
