import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_CAMPUS, INITIAL_INCIDENTS } from '../data/mockData';
import type { Technician } from '../types';
import { csvCell, toCsv } from './csv';
import { EXPORT_HEADERS, exportFilename, incidentsToCsv } from './incidentExport';
import {
  DEFAULT_FILTERS,
  UNASSIGNED,
  filterIncidents,
  hasActiveFilters,
  type IncidentFilters,
} from './incidentFilters';
import { incidentFilterStore } from './incidentFilters';

const TEST_TECHNICIANS: Technician[] = [
  { id: 'officer-a', name: 'OfficerA' },
  { id: 'officer-b', name: 'OfficerB' },
  { id: 'officer-c', name: 'OfficerC' },
];
const TEST_INCIDENTS = INITIAL_INCIDENTS.map((incident, index) => ({
  ...incident,
  assigneeId:
    index === 0
      ? 'officer-a'
      : index === 1 || index === 4
        ? 'officer-b'
        : index === 2
          ? 'officer-c'
          : undefined,
}));

const run = (changes: Partial<IncidentFilters>) =>
  filterIncidents(TEST_INCIDENTS, { ...DEFAULT_FILTERS, ...changes }, TEST_TECHNICIANS).map((i) => i.id);

describe('filterIncidents', () => {
  it('returns everything with no filters', () => {
    expect(run({})).toEqual(INITIAL_INCIDENTS.map((i) => i.id));
  });

  it('finds tickets by id, ignoring case', () => {
    expect(run({ search: 'inc-20261103-0010' })).toEqual(['INC-20261103-0010']);
  });

  it('finds tickets by words in the title, description and assignee name', () => {
    expect(run({ search: 'projector' })).toEqual(['INC-20261104-0017', 'INC-20261101-0003']);
    expect(run({ search: 'national examinations' })).toEqual(['INC-20261104-0012']);
    expect(run({ search: 'officerc' })).toEqual(['INC-20261103-0010']);
  });

  it('needs every word to match', () => {
    expect(run({ search: 'projector lecture' })).toEqual(['INC-20261104-0017']);
    expect(run({ search: 'projector zebra' })).toEqual([]);
  });

  it('ignores extra spaces in the search', () => {
    expect(run({ search: '   wi-fi   ' })).toEqual(['INC-20261103-0010']);
  });

  it('filters by priority, sla and escalation', () => {
    expect(run({ priority: 'Critical' })).toEqual(['INC-20261104-0017', 'INC-20261104-0013']);
    expect(run({ sla: 'Breached' })).toEqual(['INC-20261104-0012']);
    expect(run({ escalatedOnly: true })).toEqual(['INC-20261104-0012']);
  });

  it('filters by assignee, including unassigned', () => {
    expect(run({ assignee: 'officer-b' })).toEqual(['INC-20261104-0012', 'INC-20261104-0013']);
    expect(run({ assignee: UNASSIGNED })).toEqual(['INC-20261101-0003']);
  });

  it('filters by department', () => {
    expect(run({ department: 'ICT' })).toHaveLength(INITIAL_INCIDENTS.length);
    expect(run({ department: 'Security' })).toEqual([]);
  });

  it('combines filters with AND', () => {
    expect(run({ priority: 'Critical', assignee: 'officer-b' })).toEqual(['INC-20261104-0013']);
    expect(run({ priority: 'Critical', sla: 'Breached' })).toEqual([]);
  });

  it('knows when a filter is active', () => {
    expect(hasActiveFilters(DEFAULT_FILTERS)).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, search: '  ' })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_FILTERS, priority: 'Low' })).toBe(true);
  });
});

describe('csv', () => {
  it('quotes commas, quotes and new lines', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('one\ntwo')).toBe('"one\ntwo"');
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell(undefined)).toBe('');
  });

  it('stops cells from running as formulas', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('@cmd')).toBe("'@cmd");
    expect(csvCell('+1')).toBe("'+1");
  });

  it('joins rows with CRLF', () => {
    expect(toCsv([['a', 'b'], [1, true]])).toBe('a,b\r\n1,true');
  });
});

describe('incidentsToCsv', () => {
  const parse = (csv: string) => csv.split('\r\n');

  it('has a header and one line per incident', () => {
    const lines = parse(incidentsToCsv(TEST_INCIDENTS, TEST_TECHNICIANS));
    expect(lines).toHaveLength(INITIAL_INCIDENTS.length + 1);
    expect(lines[0]).toBe(EXPORT_HEADERS.join(','));
  });

  it('writes the exact values for one incident', () => {
    const lines = parse(incidentsToCsv([TEST_INCIDENTS[1]], TEST_TECHNICIANS));
    expect(lines[1]).toBe(
      [
        'INC-20261104-0012',
        'Campus internet down during national/e-exams',
        'Campus internet is unavailable during national examinations.',
        'ICT',
        DEFAULT_CAMPUS,
        'High',
        'Breached',
        '5h ago',
        'Within 8 hours',
        'OfficerB',
        'Yes',
      ].join(',')
    );
  });

  it('shows unassigned tickets and trims titles', () => {
    const lines = parse(incidentsToCsv([TEST_INCIDENTS[2], TEST_INCIDENTS[3]], TEST_TECHNICIANS));
    expect(lines[1]).toContain('Staff room Wi-Fi down,');
    expect(lines[2]).toContain(',Unassigned,No');
  });

  it('keeps only the filtered tickets, in order', () => {
    const rows = filterIncidents(TEST_INCIDENTS, { ...DEFAULT_FILTERS, priority: 'Critical' }, TEST_TECHNICIANS);
    const lines = parse(incidentsToCsv(rows, TEST_TECHNICIANS));
    expect(lines.slice(1).map((line) => line.split(',')[0])).toEqual(['INC-20261104-0017', 'INC-20261104-0013']);
  });

  it('exports only the header when nothing matches', () => {
    expect(incidentsToCsv([], TEST_TECHNICIANS)).toBe(EXPORT_HEADERS.join(','));
  });

  it('names the file with the date', () => {
    expect(exportFilename('incidents', new Date('2026-10-28T10:00:00Z'))).toBe('incidents-2026-10-28.csv');
  });
});

describe('saved filters', () => {
  beforeEach(() => window.localStorage.clear());
  const active = { ...DEFAULT_FILTERS, priority: 'High' as const };

  it('saves, reloads and deletes', () => {
    let list = incidentFilterStore.save([], 'High ones', active);
    expect(incidentFilterStore.load()).toEqual([{ name: 'High ones', filters: active }]);
    list = incidentFilterStore.remove(list, 'High ones');
    expect(list).toEqual([]);
    expect(incidentFilterStore.load()).toEqual([]);
  });

  it('replaces a filter saved under the same name', () => {
    const first = incidentFilterStore.save([], 'Mine', active);
    const second = incidentFilterStore.save(first, ' mine ', { ...DEFAULT_FILTERS, sla: 'Breached' });
    expect(second).toHaveLength(1);
    expect(second[0].filters.sla).toBe('Breached');
  });

  it('ignores a blank name and survives bad stored data', () => {
    expect(incidentFilterStore.save([], '   ', active)).toEqual([]);
    window.localStorage.setItem('ismp.saved-incident-filters', '{oops');
    expect(incidentFilterStore.load()).toEqual([]);
  });
});
