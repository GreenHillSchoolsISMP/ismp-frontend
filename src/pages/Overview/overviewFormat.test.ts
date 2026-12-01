import { describe, expect, it } from 'vitest';
import type { OverviewScope } from '../../api/overview';
import { MIX_COLOURS, donutGradient, firstName, greeting, labelEvery, niceMax, scopeLabel } from './overviewFormat';

const at = (hour: number) => new Date(2026, 11, 1, hour, 0, 0);

describe('greeting', () => {
  it('follows the hour of the day', () => {
    expect(greeting(at(6))).toBe('Good morning');
    expect(greeting(at(11))).toBe('Good morning');
    expect(greeting(at(12))).toBe('Good afternoon');
    expect(greeting(at(16))).toBe('Good afternoon');
    expect(greeting(at(17))).toBe('Good evening');
    expect(greeting(at(23))).toBe('Good evening');
  });
});

describe('firstName', () => {
  it('takes the first word, and falls back when there is none', () => {
    expect(firstName('Sandrah Birungi')).toBe('Sandrah');
    expect(firstName('  Belinda  ')).toBe('Belinda');
    expect(firstName('')).toBe('there');
    expect(firstName(undefined, 'Officer')).toBe('Officer');
  });
});

describe('scopeLabel', () => {
  const base: OverviewScope = {
    role: 'Administrator',
    department_id: null,
    department: null,
    campus_id: null,
    campus: null,
    can_pick_department: true,
    can_pick_campus: true,
  };

  it('names the department and campus, or says all', () => {
    expect(scopeLabel(base)).toBe('All departments · All campuses');
    expect(scopeLabel({ ...base, department: 'ICT', campus: 'Kibuli' })).toBe('ICT · Kibuli');
    expect(scopeLabel({ ...base, department: 'ICT' })).toBe('ICT · All campuses');
    expect(scopeLabel(undefined)).toBe('');
  });
});

describe('the chart scale', () => {
  it('rounds the top up so the lines never touch the edge', () => {
    expect(niceMax(0)).toBe(5);
    expect(niceMax(4)).toBe(5);
    expect(niceMax(7)).toBe(10);
    expect(niceMax(12)).toBe(15);
    expect(niceMax(61)).toBe(70);
    expect(niceMax(430)).toBe(450);
  });

  it('prints every label for a week and about six for a month', () => {
    expect(labelEvery(7)).toBe(1);
    expect(labelEvery(30)).toBe(5);
  });
});

describe('donutGradient', () => {
  it('draws each slice from where the last one ended', () => {
    const gradient = donutGradient([{ percent: 75 }, { percent: 25 }]);

    expect(gradient).toBe(`conic-gradient(${MIX_COLOURS[0]} 0% 75%, ${MIX_COLOURS[1]} 75% 100%)`);
  });

  it('is a plain grey ring when there is nothing to show', () => {
    expect(donutGradient([])).toBe('#e2e8f0');
    expect(donutGradient([{ percent: 0 }])).toBe('#e2e8f0');
  });
});
