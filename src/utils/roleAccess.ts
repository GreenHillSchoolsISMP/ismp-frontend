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

export const DASHBOARD_PAGE_ROLES: string[] = [
  'Department Supervisor',
  'Department Head',
  'Administrator',
];

export const ADMIN_PAGE_ROLES: string[] = ['Administrator'];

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
