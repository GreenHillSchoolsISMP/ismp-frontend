/**
 * Which role may open which part of the app.
 *
 * The three lists here are the single source of truth for both the route
 * guards (`RoleGuard`) and the sidebar menu (`navItems.ts`), so the menu can
 * never offer a page the guard would refuse.
 *
 * They follow the backend role sets in `ismp/campus_queue.py`:
 * - the campus queue is where tickets are picked up and worked: the officer's
 *   page, which supervisors and administrators may use too,
 * - the department dashboard belongs to the supervisors and heads,
 * - the admin pages belong to the administrator.
 */
export const OFFICER_PAGE_ROLES: string[] = [
  'Campus Action Officer',
  'Department Supervisor',
  'Administrator',
];

/**
 * Who may open one ticket's work page (`/officer/tickets/:id`). A Department
 * Head opens it from the dashboard lists, but does not get the campus queue
 * itself, so this list is wider than `OFFICER_PAGE_ROLES` and the menu keeps
 * using that one.
 */
export const TICKET_PAGE_ROLES: string[] = [...OFFICER_PAGE_ROLES, 'Department Head'];

export const DASHBOARD_PAGE_ROLES: string[] = [
  'Department Supervisor',
  'Department Head',
  'Administrator',
];

export const ADMIN_PAGE_ROLES: string[] = ['Administrator'];

/**
 * Who may open Team workload, the officers and the tickets on their desks. An
 * administrator sees every campus and department; a department head sees only
 * their own department (the server decides, whatever the page asks for).
 * Supervisors keep their own queue pages, and officers cannot see each other.
 */
export const WORKLOAD_PAGE_ROLES: string[] = ['Administrator', 'Department Head'];

/**
 * Who may open the resource register: what each department keeps for the school
 * to use. An administrator sees every department, a department head their own
 * department on every campus, and a supervisor or officer their own campus and
 * department. What each may change is decided by the server.
 */
export const RESOURCE_PAGE_ROLES: string[] = [
  'Administrator',
  'Department Head',
  'Department Supervisor',
  'Campus Action Officer',
];

/**
 * Who may open the overview: the numbers a department starts its day with.
 * An administrator sees every department, a department head their own department
 * on every campus, and a supervisor or officer their own campus and department.
 */
export const OVERVIEW_PAGE_ROLES: string[] = [...RESOURCE_PAGE_ROLES];

/**
 * Who may open reports and analytics: how a department performed in a month.
 * Officers work the queue; supervisors, heads and administrators review how it went.
 * A supervisor sees their campus and department, a head their department on every
 * campus, and an administrator every department.
 */
export const REPORTS_PAGE_ROLES: string[] = ['Department Supervisor', 'Department Head', 'Administrator'];

/**
 * Who may open certificates. The Action Officer signs the work they completed,
 * the Supervisor or Department Head verifies it, and an Administrator can do
 * either in someone's place; the server decides what each may actually change.
 */
export const CERTIFICATE_PAGE_ROLES: string[] = [
  'Campus Action Officer',
  'Department Supervisor',
  'Department Head',
  'Administrator',
];

/**
 * Who may mark themselves away. Absence only matters where a signature is
 * called for — the backend hands that pen to a backup (`step_recipients` in
 * `ismp/certificates.py`) — so the switch is offered to the roles that sign.
 */
export const AWAY_ROLES: string[] = [
  'Department Supervisor',
  'Department Head',
  'Administrator',
];

/**
 * Who may open the "Escalated to me" view. Only a Department Supervisor may
 * call the backend escalation queue (`/technician/sla-escalations/`); a
 * Department Head and an Administrator read the same escalations from the
 * department queue, which scopes them to a department or to everything.
 */
export const ESCALATION_PAGE_ROLES: string[] = [
  'Department Supervisor',
  'Department Head',
  'Administrator',
];
