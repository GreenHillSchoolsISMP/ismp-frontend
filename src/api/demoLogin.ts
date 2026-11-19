import { csrfToken, dashboardPathForRole, fetchSession, type SsoUser } from "./sso";

/**
 * The demo sign-in: a form for the demo accounts, used while single sign-on is
 * unavailable. It is off unless the build sets VITE_DEMO_LOGIN, and it sits
 * beside the GreenHill sign-in code instead of replacing it.
 */

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8001/api/v1"
).replace(/\/$/, "");

/** Where the demo sign-in form lives. */
export const DEMO_LOGIN_PATH = "/demo-login";

export function isDemoLoginEnabled(): boolean {
  return ["1", "true", "yes", "on"].includes(
    (import.meta.env.VITE_DEMO_LOGIN || "").trim().toLowerCase()
  );
}

/** Signs in as a demo account and resolves with who is now signed in. */
export async function demoSignIn(
  username: string,
  password: string
): Promise<SsoUser> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  // The session check is what plants the CSRF cookie the login echoes.
  if (!csrfToken()) await fetchSession();
  const csrf = csrfToken();
  if (csrf) headers["X-CSRFToken"] = csrf;

  const response = await fetch(`${API_BASE_URL}/auth/demo-login/`, {
    method: "POST",
    credentials: "same-origin",
    headers,
    body: JSON.stringify({ username, password }),
  });
  if (!response.ok) {
    let message = "Sign-in failed. Please try again.";
    try {
      const data = (await response.json()) as { detail?: unknown };
      if (typeof data.detail === "string") message = data.detail;
    } catch {
      // keep the general message
    }
    throw new Error(message);
  }

  const session = await fetchSession();
  if (session.state !== "signed-in") {
    throw new Error("Sign-in could not be confirmed. Please try again.");
  }
  return session.user;
}

/** The home page for a demo user's role. */
export const homeForRole = dashboardPathForRole;
