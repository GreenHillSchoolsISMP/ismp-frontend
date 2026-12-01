import { describe, expect, it } from 'vitest';
import type { OperationsReportDto } from '../../api/operationsReport';
import { DEFINITIONS, barShare, buildReportCsv, formatResponse, reportFileName } from './reportsFormat';

const REPORT: OperationsReportDto = {
  scope: {
    role: 'Department Head',
    department_id: 1,
    department: 'Facilities Management',
    campus_id: null,
    campus: null,
    can_pick_department: false,
    can_pick_campus: true,
  },
  period: { month: '2026-11', label: 'November 2026', is_current: true, options: [] },
  cards: {
    received: 86,
    fulfilment: { rate: 91, on_time: 20, due: 22 },
    response: { average_hours: 4.24, answered: 80 },
    utilisation: { percent: 68 },
  },
  volume: {
    year: 2026,
    months: [
      { month: '2026-10', label: 'Oct', count: 72, selected: false },
      { month: '2026-11', label: 'Nov', count: 86, selected: true },
    ],
  },
  campuses: [
    { campus: 'Kibuli', count: 58, percent: 67 },
    { campus: 'Buwaate', count: 28, percent: 33 },
  ],
  categories: [{ category: 'Furniture & fittings', requests: 26, fulfilled: 24, rate: 92 }],
  controls: [{ key: 'overdue_work_orders', label: 'Overdue work orders', count: 2, tone: 'red', link: '/work-orders' }],
};

describe('formatResponse', () => {
  it('reads as minutes, hours or days', () => {
    expect(formatResponse(null)).toBe('—');
    expect(formatResponse(0.2)).toBe('12 min');
    expect(formatResponse(0.001)).toBe('1 min');
    expect(formatResponse(4.24)).toBe('4.2 hrs');
    expect(formatResponse(47)).toBe('47 hrs');
    expect(formatResponse(72)).toBe('3 days');
  });
});

describe('barShare', () => {
  it('scales to the tallest bar, and keeps a small one visible', () => {
    expect(barShare(86, 86)).toBe(100);
    expect(barShare(43, 86)).toBe(50);
    expect(barShare(1, 200)).toBe(3);
    expect(barShare(0, 86)).toBe(0);
    expect(barShare(0, 0)).toBe(0);
  });
});

describe('buildReportCsv', () => {
  const lines = buildReportCsv(REPORT).split('\r\n');

  it('names the month and where the numbers come from', () => {
    expect(lines[1]).toBe('Month,November 2026');
    expect(lines[2]).toBe('Scope,Facilities Management · All campuses');
  });

  it('carries every number on the page', () => {
    const text = lines.join('\n');

    expect(text).toContain('Requests received,86');
    expect(text).toContain('Fulfilment rate (%),91');
    expect(text).toContain('Average response (hours),4.2');
    expect(text).toContain('Asset utilisation (%),68');
    expect(lines).toContain('Nov,86');
    expect(lines).toContain('Kibuli,58,67');
    expect(lines).toContain('Furniture & fittings,26,24,92');
    expect(lines).toContain('Overdue work orders,2');
  });

  it('carries the definitions, so the file explains itself', () => {
    const text = lines.join('\n');

    for (const item of DEFINITIONS) expect(text).toContain(item.term);
  });

  it('leaves a number blank when there is none, and protects a cell that looks like a formula', () => {
    const empty = buildReportCsv({
      ...REPORT,
      cards: { ...REPORT.cards, fulfilment: { rate: null, on_time: 0, due: 0 }, response: { average_hours: null, answered: 0 }, utilisation: { percent: null } },
      categories: [{ category: '=SUM(A1)', requests: 1, fulfilled: 0, rate: 0 }],
    }).split('\r\n');

    expect(empty).toContain('Fulfilment rate (%),');
    expect(empty).toContain('Average response (hours),');
    expect(empty).toContain("'=SUM(A1),1,0,0");
  });
});

describe('reportFileName', () => {
  it('names the department and the month', () => {
    expect(reportFileName(REPORT, 'csv')).toBe('reports-facilities-management-2026-11.csv');
    expect(reportFileName({ ...REPORT, scope: { ...REPORT.scope, department: null } }, 'csv')).toBe(
      'reports-all-departments-2026-11.csv'
    );
  });
});
