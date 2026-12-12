/**
 * The bridge between the context engine's role codes and the role names the
 * rest of this app already gates on.
 *
 * The backend names a role `ismp.action_officer`; every page, guard and menu in
 * this app knows the same job as `Campus Action Officer` (`permissionsFor`,
 * `roleAccess` and `dashboardPathForRole` all use the display name). Keeping the
 * translation in one place means a switch cannot land someone on a page their
 * new role has no business opening.
 */

import type { ActiveContextDto, ContextOptionDto } from "../api/types";

const DISPLAY_ROLE: Record<string, string> = {
  "ismp.action_officer": "Campus Action Officer",
  "ismp.department_supervisor": "Department Supervisor",
  "ismp.department_head": "Department Head",
  "ismp.administrator": "Administrator",
  "ismp.staff": "Staff",
  "ismp.teacher": "Teacher",
  "ismp.public_reporter": "Public Reporter",
};

/**
 * The role name this app knows a context role by.
 *
 * An unrecognised code falls back to the label the server sent, so the header
 * still says something true rather than going blank when the backend grows a
 * role this build has never heard of.
 */
export function displayRoleForCode(
  roleCode: string,
  fallbackLabel = ""
): string {
  return DISPLAY_ROLE[roleCode] ?? fallbackLabel;
}

/** The same translation for an active context, or "" when there is none. */
export function displayRoleForContext(
  context: ActiveContextDto | null | undefined
): string {
  if (!context) return "";
  return displayRoleForCode(context.role_code, context.role_label);
}

/** How many assignments there are across every role. */
export function assignmentCount(options: ContextOptionDto[]): number {
  return options.reduce((total, option) => total + option.placements.length, 0);
}
