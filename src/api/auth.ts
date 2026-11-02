export interface AuthUser {
  email: string;
  name: string;
  role: string;
  authorized_systems: string[];
}

export type AuthStatus =
  | { state: "signed-in"; user: AuthUser }
  | { state: "signed-out" }
  | { state: "unreachable" };

const AUTH_API_URL = (
  import.meta.env.VITE_AUTH_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

export const AUTH_LOGIN_URL =
  import.meta.env.VITE_AUTH_LOGIN_URL || "http://localhost:5173";

/** The name auth uses for ISMP in each user's authorized_systems. */
export const ISMP_SYSTEM_NAME = "Incident Service Management";

/** Asks auth "who is signed in?" using the login cookie. */
export async function fetchAuthStatus(): Promise<AuthStatus> {
  try {
    const response = await fetch(`${AUTH_API_URL}/auth/me/`, {
      credentials: "include",
    });
    if (response.status === 401 || response.status === 403) {
      return { state: "signed-out" };
    }
    if (!response.ok) return { state: "unreachable" };
    const data = await response.json();
    if (!data.authenticated || !data.user) return { state: "signed-out" };
    return { state: "signed-in", user: data.user as AuthUser };
  } catch {
    return { state: "unreachable" };
  }
}