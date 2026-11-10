import { describe, expect, it } from 'vitest';
import { permissionsFor } from './permissions';

describe('permissionsFor', () => {
  it('grants nothing by default, even to staff', () => {
    expect(permissionsFor('Staff')).toEqual([]);
    expect(permissionsFor('Teacher')).toEqual([]);
    expect(permissionsFor('Student')).toEqual([]);
    expect(permissionsFor('Parent')).toEqual([]);
  });

  it('denies an unknown or missing role', () => {
    expect(permissionsFor('')).toEqual([]);
    expect(permissionsFor('Wizard')).toEqual([]);
  });

  it('gives the campus action officer the queue actions', () => {
    expect(permissionsFor('Campus Action Officer')).toEqual([
      'ticket:self-assign',
      'ticket:update-status',
      'ticket:work-notes',
    ]);
  });

  it('lets supervisors and administrators transfer, and nothing else', () => {
    expect(permissionsFor('Department Supervisor')).toEqual(['ticket:transfer']);
    expect(permissionsFor('Administrator')).toEqual(['ticket:transfer']);
  });

  it('keeps every officer action away from supervisors and heads', () => {
    for (const role of ['Department Supervisor', 'Department Head']) {
      expect(permissionsFor(role)).not.toContain('ticket:self-assign');
      expect(permissionsFor(role)).not.toContain('ticket:update-status');
      expect(permissionsFor(role)).not.toContain('ticket:work-notes');
    }
  });

  it('adds explicit grants on top of the role permissions', () => {
    expect(permissionsFor('Staff', ['ticket:transfer'])).toEqual([
      'ticket:transfer',
    ]);
  });
});
