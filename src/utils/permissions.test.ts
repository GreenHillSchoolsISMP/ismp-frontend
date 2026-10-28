import { describe, expect, it } from 'vitest';
import { MOCK_USER_PERMISSIONS, permissionsFor } from './permissions';

describe('permissionsFor', () => {
  it('attaches the mock grants to every user', () => {
    expect(permissionsFor('Staff')).toEqual(MOCK_USER_PERMISSIONS);
  });

  it('gives supervisors and administrators transfer rights even without a grant', () => {
    expect(permissionsFor('Department Supervisor', [])).toContain('ticket:transfer');
    expect(permissionsFor('Administrator', [])).toContain('ticket:transfer');
    expect(permissionsFor('Staff', [])).toEqual([]);
  });
});
