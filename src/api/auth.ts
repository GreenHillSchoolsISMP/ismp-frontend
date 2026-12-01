import { isRequestCancelled } from "./client";

export interface AuthUser {
  email: string;
  name: string;
  role: string;
  authorized_systems: string[];
}

export type AuthStatus =
  | { state: "signed-in"; user: AuthUser }
  | { state: "signed-out" }
  | { state: "unreachable" }
  /** The caller cancelled the check before auth answered. Nothing to do. */
  | { state: "aborted" };

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

export const AUTH_LOGIN_URL =
  import.meta.env.VITE_AUTH_LOGIN_URL || "http://localhost:5173";

/** The name auth uses for ISMP in each user's authorized_systems. */
export const ISMP_SYSTEM_NAME = "Incident Service Management";

/**
 * The GreenHill workspace picker, taken from the address this deployment
 * already configured for auth. Empty when that address was not configured, so
 * a "back to the workspace" link is left out instead of guessing a host.
 */
export function authWorkspaceUrl(): string {
  const base = (import.meta.env.VITE_AUTH_LOGIN_URL ?? "").trim();
  if (!base) return "";
  return `${base.replace(/\/$/, "")}/workspaces`;
}

/**
 * Asks auth "who is signed in?" using the login cookie.
 *
 * Pass an {@link AbortSignal} to cancel the check (for example when the screen
 * that asked for it goes away); a cancelled check reports `aborted` rather than
 * being mistaken for an unreachable auth service.
 */
export async function fetchAuthStatus(
  signal?: AbortSignal
): Promise<AuthStatus> {
  try {
    const response = await fetch(`${AUTH_API_URL}/auth/me/`, {
      credentials: "include",
      signal,
    });
    if (response.status === 401 || response.status === 403) {
      return { state: "signed-out" };
    }
    if (!response.ok) return { state: "unreachable" };
    const data = await response.json();
    if (!data.authenticated || !data.user) return { state: "signed-out" };
    return { state: "signed-in", user: data.user as AuthUser };
  } catch (error) {
    if (isRequestCancelled(error, signal)) return { state: "aborted" };
    return { state: "unreachable" };
  }
}