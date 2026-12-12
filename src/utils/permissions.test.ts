import { describe, expect, it } from 'vitest';
import { permissionsFor } from './permissions';

describe('permissionsFor', () => {
  it('grants nothing by default, even to staff', () => {
    expect(permissionsFor('Staff')).toEqual([]);
    expect(permissionsFor('Teacher')).toEqual([]);
    expect(permissionsFor('Public Reporter')).toEqual([]);
  });

  it('denies an unknown or missing role', () => {
    expect(permissionsFor('')).toEqual([]);
    expect(permissionsFor('Wizard')).toEqual([]);
  });

  it('gives the campus action officer the queue actions', () => {
    expect(permissionsFor('Action Officer')).toEqual([
      'ticket:self-assign',
      'ticket:update-status',
      'ticket:work-notes',
    ]);
  });

  it('gives supervisors and heads the same dashboard actions', () => {
    const shared = [
      'ticket:assign',
      'ticket:reassign',
      'ticket:change-priority',
      'ticket:transfer',
      'ticket:work-notes',
    ];
    expect(permissionsFor('Department Head')).toEqual([
      ...shared,
      'ticket:self-assign',
      'ticket:update-status',
    ]);
    expect(permissionsFor('Department Supervisor')).toEqual([
      ...shared,
      'ticket:escalate',
      'ticket:self-assign',
      'ticket:update-status',
    ]);
  });

  it('lets only the supervisor escalate', () => {
    expect(permissionsFor('Department Supervisor')).toContain('ticket:escalate');
    expect(permissionsFor('Department Head')).not.toContain('ticket:escalate');
    expect(permissionsFor('Administrator')).not.toContain('ticket:escalate');
  });

  it('lets an administrator work tickets and move only an escalated one to any officer', () => {
    expect(permissionsFor('Administrator')).toEqual([
      'ticket:transfer',
      'ticket:assign',
      'ticket:self-assign',
      'ticket:update-status',
      'ticket:reassign-escalated',
    ]);
    expect(permissionsFor('Administrator')).not.toContain('ticket:reassign');
    expect(permissionsFor('Administrator')).not.toContain('ticket:change-priority');
  });

  it('lets the department head pick up and work tickets', () => {
    expect(permissionsFor('Department Head')).toContain('ticket:self-assign');
    expect(permissionsFor('Department Head')).toContain('ticket:update-status');
  });

  it('adds explicit grants on top of the role permissions', () => {
    expect(permissionsFor('Staff', ['ticket:transfer'])).toEqual([
      'ticket:transfer',
    ]);
  });
});