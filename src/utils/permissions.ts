export type Permission =
  | 'ticket:transfer'
  | 'ticket:self-assign'
  | 'ticket:update-status'
  | 'ticket:work-notes';

/**
 * What a Level 2 (Campus Action Officer) may do in the campus department queue.
 * Mirrors the backend: `ASSIGN_ROLES`, `STATUS_UPDATE_ROLES` and
 * `NOTE_WRITE_ROLES` in `ismp/ticket_assignment.py`, `ismp/ticket_status.py`
 * and `ismp/work_notes.py` all hold the officer role only.
 */
const CAMPUS_ACTION_OFFICER: Permission[] = [
  'ticket:self-assign',
  'ticket:update-status',
  'ticket:work-notes',
];

/**
 * Permissions each role holds, derived from the role on the session
 * (`GET /api/v1/auth/session/`). Anything not listed here holds nothing:
 * there are no default grants, so a missing or unrecognised role is denied.
 *
 * The backend stays the authority — every check here has a matching
 * `permission_classes` entry on the endpoint the action calls.
 */
const ROLE_PERMISSIONS: Record<string, Permission[]> = {
  Staff: [],
  Teacher: [],
  Student: [],
  Parent: [],
  'Campus Action Officer': CAMPUS_ACTION_OFFICER,
  // `TRANSFER_ROLES` in ismp/ticket_transfer.py
  'Department Supervisor': ['ticket:transfer'],
  'Department Head': [],
  // An Administrator may transfer, but not accept or update an officer's ticket.
  Administrator: ['ticket:transfer'],
};

/**
 * The permissions of a role, plus any explicit grants the backend sends with
 * the profile. Both default to nothing, so the result is deny-by-default.
 */
export function permissionsFor(
  role: string,
  granted: Permission[] = []
): Permission[] {
  return [...new Set([...granted, ...(ROLE_PERMISSIONS[role] ?? [])])];
}
