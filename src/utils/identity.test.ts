import { describe, expect, it } from 'vitest';
import {
  NO_VALUE,
  identityFor,
  initialsFromEmail,
  initialsFromName,
  withRole,
} from './identity';

describe('initialsFromName', () => {
  it('takes the first and last initial', () => {
    expect(initialsFromName('Samuel Okello')).toBe('SO');
    expect(initialsFromName('Mary Grace Nakato')).toBe('MN');
  });

  it('takes the first two letters of a single word', () => {
    expect(initialsFromName('Administrator')).toBe('AD');
  });

  it('returns nothing for a blank name', () => {
    expect(initialsFromName('   ')).toBe('');
  });
});

describe('initialsFromEmail', () => {
  it('derives initials from the local part', () => {
    expect(initialsFromEmail('samuel.owino@greenhill.edu')).toBe('SO');
    expect(initialsFromEmail('grace_nakato@greenhill.edu')).toBe('GN');
  });

  it('takes the first two letters of a single-part address', () => {
    expect(initialsFromEmail('samuel@greenhill.edu')).toBe('SA');
  });

  it('returns nothing for a blank address', () => {
    expect(initialsFromEmail('')).toBe('');
  });
});

describe('identityFor', () => {
  const session = {
    fullName: 'Samuel Okello',
    email: 'samuel.owino@greenhill.edu',
    role: 'Campus Action Officer',
    campus: 'Main Campus',
    department: 'ICT',
  };

  it('formats the signed-in user for the sidebar and page headers', () => {
    expect(identityFor(session)).toEqual({
      name: 'Samuel Okello',
      initials: 'SO',
      role: 'Campus Action Officer',
      campus: 'Main Campus',
      department: 'ICT',
      scope: 'Main Campus · ICT',
      line: 'Campus Action Officer | Main Campus · ICT',
    });
  });

  it('falls back to — for facts the session does not carry', () => {
    const identity = identityFor({ role: 'Staff' });

    expect(identity.name).toBe(NO_VALUE);
    expect(identity.campus).toBe(NO_VALUE);
    expect(identity.department).toBe(NO_VALUE);
    expect(identity.scope).toBe(`${NO_VALUE} · ${NO_VALUE}`);
    expect(identity.line).toBe(`Staff | ${NO_VALUE} · ${NO_VALUE}`);
  });

  it('derives the initials from the email when there is no name', () => {
    expect(identityFor({ email: 'grace.nakato@greenhill.edu' }).initials).toBe(
      'GN'
    );
  });

  it('uses the profile initials only when no name or email is known', () => {
    expect(identityFor({}, 'SO').initials).toBe('SO');
    expect(identityFor({ fullName: 'Samuel Okello' }, 'XX').initials).toBe(
      'SO'
    );
  });

  it('shows — for everything when there is no session at all', () => {
    expect(identityFor(null)).toEqual({
      name: NO_VALUE,
      initials: NO_VALUE,
      role: NO_VALUE,
      campus: NO_VALUE,
      department: NO_VALUE,
      scope: `${NO_VALUE} · ${NO_VALUE}`,
      line: `${NO_VALUE} · ${NO_VALUE}`,
    });
  });
});

describe('withRole', () => {
  it('puts the session role in front of a page note', () => {
    const identity = identityFor({
      fullName: 'Samuel Okello',
      role: 'Department Supervisor',
      campus: 'Main Campus',
      department: 'ICT',
    });

    expect(withRole(identity, 'Breach Queue')).toBe(
      'Department Supervisor | Breach Queue'
    );
  });

  it('shows the note alone when the role is unknown', () => {
    expect(withRole(identityFor(null), 'Breach Queue')).toBe('Breach Queue');
  });
});

describe('identityFor — roles that are not tied to one place', () => {
  it('shows an administrator as working across every campus and department', () => {
    const identity = identityFor({ role: 'Administrator' });
    expect(identity.scope).toBe('All campuses · All departments');
    expect(identity.line).toBe('Administrator | All campuses · All departments');
  });

  it('shows a department head across every campus, with their own department', () => {
    const identity = identityFor({ role: 'Department Head', department: 'ICT' });
    expect(identity.scope).toBe('All campuses · ICT');
  });

  it('still prefers a real campus and department when an administrator has them', () => {
    const identity = identityFor({
      role: 'Administrator',
      campus: 'Main Campus',
      department: 'ICT',
    });
    expect(identity.scope).toBe('Main Campus · ICT');
  });

  it('keeps the dash for roles that should have a place and do not', () => {
    expect(identityFor({ role: 'Campus Action Officer' }).scope).toBe(`${NO_VALUE} · ${NO_VALUE}`);
    expect(identityFor({ role: 'Department Supervisor' }).scope).toBe(`${NO_VALUE} · ${NO_VALUE}`);
  });
});
