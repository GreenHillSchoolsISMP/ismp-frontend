import type { UserProfile } from '../context/UserContext';

/** Stands in for anything the signed-in session does not carry. */
export const NO_VALUE = '—';

/** The signed-in person, already formatted for the chrome. */
export interface SessionIdentity {
  name: string;
  initials: string;
  /** The ISMP role label, e.g. `Campus Action Officer`. */
  role: string;
  campus: string;
  department: string;
  /** `Campus · Department`. */
  scope: string;
  /** `Role | Campus · Department`, the line under a page title. */
  line: string;
}

type IdentitySource =
  | Partial<Pick<UserProfile, 'fullName' | 'email' | 'role' | 'campus' | 'department'>>
  | null
  | undefined;

/** `"Samuel Okello"` → `"SO"`; one word gives its first two letters. */
export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** `"samuel.owino@greenhill.edu"` → `"SO"`, the fallback when there is no name. */
export function initialsFromEmail(email: string): string {
  const local = email.trim().split('@')[0];
  const parts = local.split(/[._\-+\s]+/).filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Everything the sidebar and the page headers need about the signed-in user.
 * Missing facts become `—` rather than a placeholder person.
 *
 * @param fallbackInitials the profile's own initials, used only when the
 *   session carries neither a name nor an email to derive them from.
 */
export function identityFor(
  source: IdentitySource,
  fallbackInitials = ''
): SessionIdentity {
  const name = source?.fullName?.trim() ?? '';
  const email = source?.email?.trim() ?? '';
  const role = source?.role?.trim() ?? '';
  const campus = source?.campus?.trim() ?? '';
  const department = source?.department?.trim() ?? '';
  // These roles are not tied to one campus (or department), so the dash is
  // replaced by what they really have: everything.
  const wide =
    role === 'Administrator'
      ? { campus: 'All campuses', department: 'All departments' }
      : role === 'Department Head'
        ? { campus: 'All campuses', department: '' }
        : { campus: '', department: '' };
  const scope = `${campus || wide.campus || NO_VALUE} · ${
    department || wide.department || NO_VALUE
  }`;

  return {
    name: name || NO_VALUE,
    initials:
      initialsFromName(name) ||
      initialsFromEmail(email) ||
      fallbackInitials.trim() ||
      NO_VALUE,
    role: role || NO_VALUE,
    campus: campus || NO_VALUE,
    department: department || NO_VALUE,
    scope,
    line: role ? `${role} | ${scope}` : scope,
  };
}

/** `Role | <description>`, for pages that add their own note under the title. */
export function withRole(identity: SessionIdentity, description: string): string {
  return identity.role === NO_VALUE ? description : `${identity.role} | ${description}`;
}
