import { describe, expect, it } from 'vitest';
import { allowsAnonymousReports, resolveDepartmentVisual } from './departments';

/**
 * The backend owns department names, so the anonymous rules are read off the
 * name. They match whole words, ignore case and take the usual spellings.
 */
describe('allowsAnonymousReports', () => {
  it.each([
    'Security',
    'security',
    'SECURITY & Safety',
    'Boarding & Pastoral (Pastoral)',
    'Pastoral Care',
    'Student Affairs',
    'Students Affairs',
    "Student's Affairs",
    'HR',
    'hr',
    'Human Resource',
    'Human Resources',
    'Human-Resource Management',
  ])('accepts anonymous reports for %s', (name) => {
    expect(allowsAnonymousReports(name)).toBe(true);
  });

  it.each([
    'ICT',
    'Facilities Management',
    'Transport',
    'Marketing & Communications',
    'Administration',
    'Catering Services',
  ])('takes no anonymous reports for %s', (name) => {
    expect(allowsAnonymousReports(name)).toBe(false);
  });

  it('matches HR as a whole word only', () => {
    expect(allowsAnonymousReports('Northridge')).toBe(false);
    expect(allowsAnonymousReports('Chronicle Media')).toBe(false);
    expect(allowsAnonymousReports('HR')).toBe(true);
  });
});

describe('resolveDepartmentVisual', () => {
  it('gives a sensitive team its own artwork and the anonymous flag', () => {
    const visual = resolveDepartmentVisual('Student Affairs');

    expect(visual.shortName).toBe('Student Life');
    expect(visual.allowAnonymous).toBe(true);
  });

  it('keeps the default artwork and no anonymous reports for an unknown team', () => {
    const visual = resolveDepartmentVisual('Catering Services');

    expect(visual.shortName).toBe('Department');
    expect(visual.allowAnonymous).toBe(false);
  });
});
