/**
 * The signed-in account's working context: the role and the place it is worked
 * in.
 *
 * Three calls, all on the account's own surface (`/api/v1/me/context/`):
 *
 * `GET`    what the account may work as, and what it is working as now
 * `PUT`    switch to one of those
 * `DELETE` stand down (used when the person signs out)
 *
 * The engine behind it can be switched off for a deployment
 * (`ISMP_PLACEMENTS_ENABLED`). The read then answers `operational: false` with
 * no options, which is what tells the header to keep the single role it has and
 * offer nothing.
 */

import { apiClient, toApiError } from "./client";
import { rememberContext } from "./contextHandle";
import type {
  ActiveContextDto,
  ContextBootstrapDto,
  ContextOptionDto,
  ContextSwitchDto,
} from "./types";

/** What the switcher draws: one line per assignment, plus the active one. */
export interface WorkContext {
  /** The active assignment, or `null` when nothing has been chosen yet. */
  active: ActiveContextDto | null;
  /** Every assignment the account holds, grouped by role. */
  options: ContextOptionDto[];
  /** Whether there is more than one assignment, i.e. anything to switch to. */
  switchable: boolean;
  /** Whether the deployment runs the context engine at all. */
  operational: boolean;
  /** Signed in, but no placement yet: an administrator has to assign one. */
  setupRequired: boolean;
}

export const EMPTY_WORK_CONTEXT: WorkContext = {
  active: null,
  options: [],
  switchable: false,
  operational: false,
  setupRequired: false,
};

/** The endpoints in the order they are tried: the own surface first. */
const CONTEXT_PATHS = ["/me/context/", "/auth/context/"] as const;

function pathAfter(status: number | null, index: number): string {
  // A deployment that has not taken the `/me/` surface yet answers 404 there;
  // the older path serves the same read, so the switcher still works.
  return status === 404 && index + 1 < CONTEXT_PATHS.length
    ? CONTEXT_PATHS[index + 1]
    : CONTEXT_PATHS[index];
}

/** Reads what the account may work as. Never writes. */
export async function fetchWorkContext(
  signal?: AbortSignal
): Promise<WorkContext> {
  let index = 0;
  for (let attempt = 0; attempt < CONTEXT_PATHS.length; attempt += 1) {
    const path = CONTEXT_PATHS[index];
    try {
      const response = await apiClient.get<ContextBootstrapDto>(path, {
        signal,
      });
      return readWorkContext(response.data);
    } catch (error) {
      const next = pathAfter(toApiError(error).status, index);
      if (next === path) throw error;
      index += 1;
    }
  }
  return EMPTY_WORK_CONTEXT;
}

/** `GET /me/context/` → the shape the switcher draws, and the header reads. */
export function readWorkContext(
  payload: ContextBootstrapDto | null
): WorkContext {
  if (!payload || typeof payload !== "object") return EMPTY_WORK_CONTEXT;
  return {
    active: readActive(payload.context),
    options: Array.isArray(payload.options) ? payload.options : [],
    switchable: payload.switchable === true,
    operational: payload.operational === true,
    setupRequired: payload.setup_required === true,
  };
}

function readActive(payload: unknown): ActiveContextDto | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as ActiveContextDto;
  if (typeof data.role_code !== "string" || !data.role_code) return null;
  return data;
}

/**
 * Switches the account to one assignment and keeps the handle it returns.
 *
 * The browser is only *asking*: the server checks the role and the placement
 * against what the account actually holds, and refuses with 403 when they are
 * not held. The 409s mean "not set up" or "pick one", never "not allowed".
 */
export async function switchWorkContext(
  roleCode: string,
  placementId: number | null
): Promise<ActiveContextDto> {
  const response = await apiClient.put<ContextSwitchDto>("/me/context/", {
    role_code: roleCode,
    selection: "ONE",
    placement_id: placementId,
  });
  const data = response.data;
  if (data?.handle) rememberContext(data.handle, data.header);
  return data;
}

