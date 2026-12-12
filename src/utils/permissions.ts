export type Permission =
  | 'ticket:transfer'
  | 'ticket:self-assign'
  | 'ticket:update-status'
  | 'ticket:work-notes'
  | 'ticket:assign'
  | 'ticket:reassign'
  | 'ticket:reassign-escalated'
  | 'ticket:change-priority'
  | 'ticket:escalate';

/**
 * What a Level 2 (Action Officer) may do in the campus department queue.
 * Mirrors the backend: `ASSIGN_ROLES` and `STATUS_UPDATE_ROLES` hold the
 * officer, supervisor and administrator roles; `NOTE_WRITE_ROLES` holds the
 * officer, supervisors and heads.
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
  'Public Reporter': [],
  'Action Officer': CAMPUS_ACTION_OFFICER,
  // Only the supervisor escalates, and only to the head. A supervisor may also
  // pick up and work tickets, like an officer (not the officer's notes twice).
  'Department Supervisor': [
    ...SUPERVISION,
    'ticket:escalate',
    'ticket:self-assign',
    'ticket:update-status',
  ],
  // A head may pick up and work tickets too, like a supervisor. The backend
  // allows it; only the supervisor escalates.
  'Department Head': [
    ...SUPERVISION,
    'ticket:self-assign',
    'ticket:update-status',
  ],
  // An administrator may transfer and assign a ticket nobody holds yet, pick up
  // and work tickets, and move an escalated ticket to any officer. Reassigning
  // a ticket that is not escalated is left to the supervisor.
  Administrator: [
    'ticket:transfer',
    'ticket:assign',
    'ticket:self-assign',
    'ticket:update-status',
    'ticket:reassign-escalated',
  ],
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