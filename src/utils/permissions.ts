export type Permission =
  | 'ticket:transfer'
  | 'ticket:self-assign'
  | 'ticket:update-status'
  | 'ticket:work-notes'
  | 'ticket:assign'
  | 'ticket:reassign'
  | 'ticket:change-priority'
  | 'ticket:escalate';

/**
 * What a Level 2 (Campus Action Officer) may do in the campus department queue.
 * Mirrors the backend: `ASSIGN_ROLES` and `STATUS_UPDATE_ROLES` hold the
 * officer role only; `NOTE_WRITE_ROLES` also holds supervisors and heads.
 */
const CAMPUS_ACTION_OFFICER: Permission[] = [
  'ticket:self-assign',
  'ticket:update-status',
  'ticket:work-notes',
];

/**
 * Supervisors and department heads share one dashboard. Mirrors
 * `REASSIGN_ROLES`, `TRANSFER_ROLES`, `NOTE_WRITE_ROLES` and
 * `CanChangeTicketPriority` on the backend.
 */
const SUPERVISION: Permission[] = [
  'ticket:assign',
  'ticket:reassign',
  'ticket:change-priority',
  'ticket:transfer',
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
  // Only the supervisor escalates, and only to the head.
  'Department Supervisor': [...SUPERVISION, 'ticket:escalate'],
  'Department Head': SUPERVISION,
  // An administrator may transfer and assign a ticket nobody holds yet, but
  // not reassign one that already has an assignee.
  Administrator: ['ticket:transfer', 'ticket:assign'],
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