export type Permission =
  | 'ticket:transfer'
  | 'ticket:self-assign'
  | 'ticket:update-status'
  | 'ticket:work-notes';

/** Level 2 (Campus Action Officer): work the campus department queue. */
const CAMPUS_ACTION_OFFICER: Permission[] = [
  'ticket:self-assign',
  'ticket:update-status',
  'ticket:work-notes',
];

/**
 * Mock: grants attached to the signed-in user until the backend returns a
 * `permissions` list on `GET /profile/`. Replace this with `dto.permissions`.
 */
export const MOCK_USER_PERMISSIONS: Permission[] = [
  'ticket:transfer',
  ...CAMPUS_ACTION_OFFICER,
];

/** Permissions implied by a role, on top of any explicit grants. */
const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  Administrator: ['ticket:transfer'],
  'Department Supervisor': ['ticket:transfer'],
  'Campus Action Officer': CAMPUS_ACTION_OFFICER,
};

export function permissionsFor(
  role: string,
  granted: Permission[] = MOCK_USER_PERMISSIONS
): Permission[] {
  return [...new Set([...granted, ...(ROLE_PERMISSIONS[role] ?? [])])];
}
