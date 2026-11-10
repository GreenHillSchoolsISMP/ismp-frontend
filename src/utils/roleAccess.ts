/**
 * Which role may open which part of the app.
 *
 * The three lists here are the single source of truth for both the route
 * guards (`RoleGuard`) and the sidebar menu (`navItems.ts`), so the menu can
 * never offer a page the guard would refuse.
 *
 * They follow the backend role sets in `ismp/campus_queue.py`:
 * - the campus queue is the officer's page (administrators may open everything),
 * - the department dashboard belongs to the supervisors and heads,
 * - the admin pages belong to the administrator.
 */
export const OFFICER_PAGE_ROLES: string[] = [
  'Campus Action Officer',
  'Administrator',
];

export const DASHBOARD_PAGE_ROLES: string[] = [
  'Department Supervisor',
  'Department Head',
  'Administrator',
];

export const ADMIN_PAGE_ROLES: string[] = ['Administrator'];
