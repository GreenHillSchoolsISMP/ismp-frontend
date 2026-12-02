/**
 * The GreenHill workspace: the one place where a person signs in and picks the
 * system they want. ISMP never shows a sign-in page of its own, so a browser
 * that reaches it without an auth session is simply forwarded there.
 */

/**
 * Where signing in happens for this deployment, or "" when neither setting is
 * present, so nothing is ever sent to a guessed host.
 *
 * The settings are read on every call rather than once when this file loads, so
 * the values in force at the time are always the ones used.
 */
export function authWorkspaceUrl(): string {
  const configured = (import.meta.env.VITE_AUTH_WORKSPACE_URL ?? "").trim();
  if (configured) return configured;
  const login = (import.meta.env.VITE_AUTH_LOGIN_URL ?? "").trim();
  return login ? `${login.replace(/\/$/, "")}/workspaces` : "";
}
