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

  it.each(['ICT', 'Facilities Management', 'Transport', 'Catering Services', 'Security'])(
    'takes anonymous reports for %s',
    (name) => {
      expect(allowsAnonymousReports(name)).toBe(true);
    }
  );
});

describe('resolveDepartmentVisual', () => {
  it('gives a sensitive team its own artwork and the anonymous flag', () => {
    const visual = resolveDepartmentVisual('Student Affairs');

    expect(visual.shortName).toBe('Student Life');
    expect(visual.allowAnonymous).toBe(true);
  });

  it('uses the kitchen artwork for kitchen and catering departments', () => {
    const visual = resolveDepartmentVisual('Catering Services');

    expect(visual.shortName).toBe('Kitchen & Catering');
    expect(visual.image).toContain('kitchen');
    expect(visual.allowAnonymous).toBe(true);
  });

  it('uses the first-aid artwork for the department of sickbay', () => {
    const visual = resolveDepartmentVisual('Department of Sickbay');

    expect(visual.shortName).toBe('Sickbay');
    expect(visual.image).toContain('First%20Aid%20Room');
    expect(visual.allowAnonymous).toBe(true);
  });

  it('keeps the default artwork for an unknown team', () => {
    const visual = resolveDepartmentVisual('Unknown Department');

    expect(visual.shortName).toBe('Department');
    expect(visual.image).toContain('administration');
  });
});
